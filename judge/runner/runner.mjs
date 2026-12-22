// Runs INSIDE the sandbox container. It reads one JSON job from stdin, executes the program with a wall-clock
// limit and output caps, and prints ONE JSON line (the result) on stdout. The user's own stdout and stderr are
// captured into that JSON, never passed through, so they cannot forge or corrupt the result.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUTPUT_CAP = Number(process.env.RUNNER_OUTPUT_CAP || 1_048_576);
const TIME_LIMIT_MS = Number(process.env.RUNNER_TIME_LIMIT_MS || 2000);
const MEMORY_LIMIT_MB = Number(process.env.RUNNER_MEMORY_LIMIT_MB || 256);
const WORK_ROOT = process.env.RUNNER_WORKDIR || '/tmp';
const SQL_RUNNER = process.env.RUNNER_SQL_SCRIPT || '/opt/runner/sql_runner.py';
const COMPILE_TIMEOUT_MS = 5000;
const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$/;

const CHILD_ENV = { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: WORK_ROOT, LANG: 'C.UTF-8', PYTHONDONTWRITEBYTECODE: '1', PYTHONUNBUFFERED: '1' };

function readStdin() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.on('data', (c) => chunks.push(c));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', reject);
  });
}

function readNumber(file) {
  try { return Number(fs.readFileSync(file, 'utf8').trim()) || 0; } catch { return 0; }
}
function oomKills() {
  try {
    const m = /oom_kill (\d+)/.exec(fs.readFileSync('/sys/fs/cgroup/memory.events', 'utf8'));
    return m ? Number(m[1]) : 0;
  } catch { return 0; }
}

/** Runs a command with a wall-clock limit and capped output. Returns raw facts. */
function runProcess(cmd, args, { cwd, input, timeoutMs }) {
  return new Promise((resolve) => {
    const started = process.hrtime.bigint();
    let stdout = '';
    let stderr = '';
    let outBytes = 0;
    let errBytes = 0;
    let timedOut = false;
    let outputExceeded = false;
    let spawnError = null;
    let child;
    try {
      child = spawn(cmd, args, { cwd, env: CHILD_ENV, stdio: ['pipe', 'pipe', 'pipe'], detached: true });
    } catch (e) {
      resolve({ code: null, signal: null, stdout: '', stderr: String(e.message), timedOut: false, outputExceeded: false, ms: 0, spawnError: String(e.message) });
      return;
    }
    const killGroup = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch { /* already gone */ } } };
    const timer = setTimeout(() => { timedOut = true; killGroup(); }, timeoutMs);
    const take = (which) => (d) => {
      if (which === 'out') {
        if (outBytes < OUTPUT_CAP) { stdout += d.toString('utf8', 0, Math.min(d.length, OUTPUT_CAP - outBytes)); }
        outBytes += d.length;
        if (outBytes > OUTPUT_CAP && !outputExceeded) { outputExceeded = true; killGroup(); }
      } else {
        if (errBytes < OUTPUT_CAP) { stderr += d.toString('utf8', 0, Math.min(d.length, OUTPUT_CAP - errBytes)); }
        errBytes += d.length;
        if (errBytes > OUTPUT_CAP && !outputExceeded) { outputExceeded = true; killGroup(); }
      }
    };
    child.stdout.on('data', take('out'));
    child.stderr.on('data', take('err'));
    child.stdin.on('error', () => {});
    child.on('error', (e) => { spawnError = String(e.message); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      killGroup(); // reap anything the program left behind
      resolve({ code, signal, stdout, stderr, timedOut, outputExceeded, ms: Number((process.hrtime.bigint() - started) / 1_000_000n), spawnError });
    });
    child.stdin.end(input || '');
  });
}

function fail(message) {
  return { exitCode: null, stdout: '', stderr: message, timedOut: false, memoryExceeded: false, compileError: false, runtimeMs: 0, memoryKb: 0 };
}

export async function execute(job) {
  const language = job.language;
  const dir = fs.mkdtempSync(path.join(WORK_ROOT, 'job-'));
  try {
    let entry;
    if (language === 'sql') {
      fs.writeFileSync(path.join(dir, 'setup.sql'), job.stdin || '');
      fs.writeFileSync(path.join(dir, 'query.sql'), job.source);
    } else if (Array.isArray(job.files) && job.files.length) {
      for (const f of job.files) {
        if (!FILE_NAME.test(f.name) || f.name.includes('..')) return fail('Invalid file name.');
        fs.writeFileSync(path.join(dir, f.name), f.content);
      }
      entry = job.entry;
      if (!FILE_NAME.test(entry) || !fs.existsSync(path.join(dir, entry))) return fail('Invalid entry file.');
    } else {
      entry = language === 'python' ? 'main.py' : 'main.js';
      fs.writeFileSync(path.join(dir, entry), job.source);
    }

    let compile = null;
    let cmd;
    let args;
    if (language === 'javascript') {
      compile = ['node', ['--check', entry]];
      cmd = 'node';
      args = [`--max-old-space-size=${Math.max(16, MEMORY_LIMIT_MB)}`, entry];
    } else if (language === 'python') {
      compile = ['python3', ['-I', '-B', '-c', 'import sys\ncompile(open(sys.argv[1], encoding="utf-8").read(), sys.argv[1], "exec")', entry]];
      cmd = 'python3';
      args = ['-I', '-B', entry];
    } else if (language === 'sql') {
      cmd = 'python3';
      args = ['-I', '-B', SQL_RUNNER];
    } else {
      return fail('Unsupported language.');
    }

    if (compile) {
      const c = await runProcess(compile[0], compile[1], { cwd: dir, timeoutMs: COMPILE_TIMEOUT_MS });
      if (c.spawnError) return fail(c.spawnError);
      if (c.code !== 0 || c.timedOut) {
        return { exitCode: c.code, stdout: '', stderr: c.stderr.slice(0, 4000), timedOut: false, memoryExceeded: false, compileError: true, runtimeMs: 0, memoryKb: 0 };
      }
    }

    const baseline = readNumber('/sys/fs/cgroup/memory.current');
    const oomBefore = oomKills();
    const r = await runProcess(cmd, args, { cwd: dir, input: language === 'sql' ? '' : job.stdin, timeoutMs: TIME_LIMIT_MS });
    if (r.spawnError) return fail(r.spawnError);

    const peak = readNumber('/sys/fs/cgroup/memory.peak');
    const heapOom = /heap out of memory|MemoryError|Cannot allocate memory/.test(r.stderr);
    const oomKilled = oomKills() > oomBefore;
    // SQL runner exit code 3 means the SQL failed to parse. That is the SQL equivalent of a compile error.
    const sqlSyntax = language === 'sql' && r.code === 3;
    let stderr = r.stderr;
    if (r.outputExceeded) stderr += '\nOutput limit exceeded.';
    return {
      exitCode: r.timedOut || r.outputExceeded ? null : r.signal ? null : r.code,
      stdout: r.stdout,
      stderr,
      timedOut: r.timedOut,
      memoryExceeded: !r.timedOut && (heapOom || oomKilled),
      compileError: sqlSyntax,
      runtimeMs: r.ms,
      memoryKb: peak > baseline ? Math.round((peak - baseline) / 1024) : 0,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (!process.env.RUNNER_NO_AUTOSTART) {
  let result;
  try {
    const job = JSON.parse(await readStdin());
    result = await execute(job);
  } catch (e) {
    result = fail('Runner failure.');
    result.internalError = true;
  }
  process.stdout.write(JSON.stringify(result) + '\n');
  process.exit(0);
}
