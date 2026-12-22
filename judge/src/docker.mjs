import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';

export const JOB_LABEL = 'cfrsi-learn.judge=1';

/**
 * The isolation profile. Every flag here is asserted by a unit test, so removing one fails the build.
 *
 *  --network none            no network at all (no DNS, no loopback to the host)
 *  --read-only               root filesystem is immutable
 *  --tmpfs /tmp ...          the ONLY writable place: RAM-backed, size-capped, noexec, destroyed with the container
 *  --memory / --memory-swap  hard memory ceiling, swap disabled by making both equal
 *  --cpus                    CPU share ceiling
 *  --pids-limit              stops fork bombs
 *  --cap-drop ALL            no Linux capabilities
 *  --security-opt no-new-privileges   setuid binaries cannot raise privileges
 *  --user 65534:65534        non-root (nobody)
 *  --ulimit fsize            largest file a process can write
 *  --ulimit nofile / core    open-file ceiling, no core dumps
 */
export function buildCreateArgs(cfg, { name, instanceId, memoryLimitMb, timeLimitMs }) {
  const containerMb = memoryLimitMb + cfg.runnerOverheadMb;
  const fsize = cfg.fileSizeMb * 1024 * 1024;
  return [
    'create',
    '--name', name,
    '--label', JOB_LABEL,
    '--label', `cfrsi-learn.judge.instance=${instanceId}`,
    '-i',
    '--network', 'none',
    '--read-only',
    '--tmpfs', `/tmp:rw,noexec,nosuid,nodev,size=${cfg.tmpfsMb}m`,
    '--memory', `${containerMb}m`,
    '--memory-swap', `${containerMb}m`,
    '--cpus', String(cfg.cpus),
    '--pids-limit', String(cfg.pidsLimit),
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--user', '65534:65534',
    '--ulimit', `fsize=${fsize}:${fsize}`,
    '--ulimit', 'nofile=64:64',
    '--ulimit', 'core=0',
    '--workdir', '/tmp',
    '--env', `RUNNER_TIME_LIMIT_MS=${timeLimitMs}`,
    '--env', `RUNNER_MEMORY_LIMIT_MB=${memoryLimitMb}`,
    '--env', `RUNNER_OUTPUT_CAP=${cfg.outputCapBytes}`,
    cfg.runnerImage,
  ];
}

/** Runs a CLI command and collects capped output. Never throws; failures are reported in the result. */
export function exec(bin, args, { input, timeoutMs = 30_000, capBytes = 4 * 1024 * 1024 } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ code: null, stdout: '', stderr: String(e.message || e), timedOut: false, spawnFailed: true });
      return;
    }
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const finish = (code, extra = {}) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut, ...extra });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout.on('data', (d) => { if (stdout.length < capBytes) stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { if (stderr.length < capBytes) stderr += d.toString('utf8'); });
    child.on('error', (e) => finish(null, { stderr: String(e.message || e), spawnFailed: true }));
    child.on('close', (code) => finish(code));
    child.stdin.on('error', () => {}); // the container may exit before reading all input
    if (input !== undefined) child.stdin.end(input);
    else child.stdin.end();
  });
}

/** Runs the Docker CLI. `dockerArgsPrefix` exists so tests can point DOCKER_BIN at node and a fake script. */
export function dock(cfg, args, opts) {
  return exec(cfg.dockerBin, [...(cfg.dockerArgsPrefix || []), ...args], opts);
}

export function newContainerName() {
  return `lw-judge-${randomBytes(8).toString('hex')}`;
}

const INTERNAL = (extra = {}) => ({
  exitCode: null, stdout: '', stderr: '', timedOut: false, memoryExceeded: false, compileError: false,
  internalError: true, runtimeMs: 0, memoryKb: 0, ...extra,
});

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
}

/** Turns the runner's JSON line into the protocol response. Anything malformed becomes an internal error. */
export function parseRunnerOutput(stdout) {
  const line = stdout.trim().split('\n').filter(Boolean).pop();
  if (!line) return null;
  let r;
  try { r = JSON.parse(line); } catch { return null; }
  if (!r || typeof r !== 'object') return null;
  return {
    exitCode: typeof r.exitCode === 'number' ? r.exitCode : null,
    stdout: typeof r.stdout === 'string' ? r.stdout : '',
    stderr: typeof r.stderr === 'string' ? r.stderr : '',
    timedOut: r.timedOut === true,
    memoryExceeded: r.memoryExceeded === true,
    compileError: r.compileError === true,
    internalError: false,
    runtimeMs: num(r.runtimeMs),
    memoryKb: num(r.memoryKb),
  };
}

/**
 * One job = one container: create, start with the payload on stdin, inspect, and ALWAYS remove.
 * The `finally` block runs on success, timeout, runner crash and any thrown error, so containers
 * (and their tmpfs contents) never outlive the job.
 */
export async function runJob(cfg, instanceId, job, active) {
  const name = newContainerName();
  active.add(name);
  try {
    const created = await dock(cfg, buildCreateArgs(cfg, { name, instanceId, memoryLimitMb: job.memoryLimitMb, timeLimitMs: job.timeLimitMs }), { timeoutMs: 30_000 });
    if (created.code !== 0) return INTERNAL();

    const payload = JSON.stringify({
      language: job.language, source: job.source, stdin: job.stdin,
      timeLimitMs: job.timeLimitMs, memoryLimitMb: job.memoryLimitMb,
      ...(job.files ? { files: job.files, entry: job.entry } : {}),
    });
    const hardDeadline = job.timeLimitMs + cfg.startupAllowanceMs;
    const started = await dock(cfg, ['start', '-a', '-i', name], { input: payload, timeoutMs: hardDeadline, capBytes: cfg.outputCapBytes * 3 });

    if (started.timedOut) {
      await dock(cfg, ['kill', name], { timeoutMs: 10_000 });
    }
    const inspected = await dock(cfg, ['inspect', '-f', '{{.State.OOMKilled}}', name], { timeoutMs: 10_000 });
    const oomKilled = inspected.stdout.trim() === 'true';

    const parsed = parseRunnerOutput(started.stdout);
    if (parsed) return oomKilled ? { ...parsed, memoryExceeded: true } : parsed;
    // The runner produced nothing usable: it was killed by the kernel, killed by us, or crashed.
    if (started.timedOut) return INTERNAL({ internalError: false, timedOut: true, runtimeMs: job.timeLimitMs });
    if (oomKilled) return INTERNAL({ internalError: false, memoryExceeded: true });
    return INTERNAL();
  } catch {
    return INTERNAL();
  } finally {
    // -f kills if still running, -v drops anonymous volumes. Retry once because removal can race with exit.
    const rm = await dock(cfg, ['rm', '-f', '-v', name], { timeoutMs: 15_000 });
    if (rm.code !== 0) await dock(cfg, ['rm', '-f', '-v', name], { timeoutMs: 15_000 });
    active.delete(name);
  }
}

/**
 * Removes judge containers this process is not currently running. Covers a previous crash of the judge itself.
 * `all` removes every labelled container (used once at start-up).
 */
export async function sweep(cfg, instanceId, active, { all = false, includeActive = false } = {}) {
  const filter = all ? JOB_LABEL : `cfrsi-learn.judge.instance=${instanceId}`;
  const listed = await dock(cfg, ['ps', '-a', '--filter', `label=${filter}`, '--format', '{{.Names}}'], { timeoutMs: 15_000 });
  if (listed.code !== 0) return 0;
  const names = listed.stdout.split('\n').map((s) => s.trim()).filter(Boolean).filter((n) => includeActive || !active.has(n));
  for (const n of names) await dock(cfg, ['rm', '-f', '-v', n], { timeoutMs: 15_000 });
  return names.length;
}
