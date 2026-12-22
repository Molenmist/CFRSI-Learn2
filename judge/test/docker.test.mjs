import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCreateArgs, parseRunnerOutput, runJob, sweep } from '../src/docker.mjs';
import { loadConfig } from '../src/config.mjs';
import { fakeDockerEnv, sampleJob } from './helpers/cfg.mjs';

const baseCfg = loadConfig({ JUDGE_TOKEN: 'x'.repeat(32) });
const create = (over = {}) => buildCreateArgs(baseCfg, { name: 'lw-judge-test', instanceId: 'inst', memoryLimitMb: 128, timeLimitMs: 2000, ...over });
const pairValue = (args, flag) => args[args.indexOf(flag) + 1];

describe('isolation flags (a missing flag fails the build)', () => {
  const args = create();
  it('disables networking', () => assert.equal(pairValue(args, '--network'), 'none'));
  it('makes the root filesystem read-only', () => assert.ok(args.includes('--read-only')));
  it('provides only a size-capped, noexec, RAM-backed /tmp', () => {
    const tmpfs = pairValue(args, '--tmpfs');
    assert.match(tmpfs, /^\/tmp:/);
    assert.match(tmpfs, /noexec/);
    assert.match(tmpfs, /nosuid/);
    assert.match(tmpfs, /size=\d+m/);
  });
  it('sets a hard memory limit with swap disabled', () => {
    assert.equal(pairValue(args, '--memory'), '192m'); // 128 user + 64 runner overhead
    assert.equal(pairValue(args, '--memory-swap'), pairValue(args, '--memory'));
  });
  it('limits CPU and process count', () => {
    assert.equal(pairValue(args, '--cpus'), '1');
    assert.equal(pairValue(args, '--pids-limit'), '64');
  });
  it('drops all capabilities and blocks privilege escalation', () => {
    assert.equal(pairValue(args, '--cap-drop'), 'ALL');
    assert.equal(pairValue(args, '--security-opt'), 'no-new-privileges');
  });
  it('runs as a non-root user', () => {
    const user = pairValue(args, '--user');
    assert.equal(user, '65534:65534');
    assert.notEqual(user.split(':')[0], '0');
  });
  it('limits file size, open files and core dumps', () => {
    const ulimits = args.flatMap((a, i) => (a === '--ulimit' ? [args[i + 1]] : []));
    assert.ok(ulimits.some((u) => u.startsWith('fsize=')));
    assert.ok(ulimits.some((u) => u.startsWith('nofile=')));
    assert.ok(ulimits.includes('core=0'));
  });
  it('never mounts anything or shares host namespaces', () => {
    for (const bad of ['-v', '--volume', '--mount', '--privileged', '--pid', '--ipc', '--device', '--add-host', '--net', '--network=host']) assert.ok(!args.includes(bad), bad);
    assert.ok(!args.some((a) => /docker\.sock|^\/(etc|proc|sys|home|var)/.test(a) && !a.startsWith('/tmp')));
  });
  it('labels containers so leftovers can be found and removed', () => {
    assert.ok(args.includes('cfrsi-learn.judge=1'));
  });
  it('does not put user data on the command line', () => {
    const joined = create({ memoryLimitMb: 128 }).join(' ');
    assert.ok(!joined.includes('SECRET'));
  });
});

describe('parseRunnerOutput', () => {
  it('reads the last JSON line and ignores noise before it', () => {
    const r = parseRunnerOutput('noise\n{"exitCode":0,"stdout":"hi","runtimeMs":5,"memoryKb":10}\n');
    assert.equal(r.stdout, 'hi');
    assert.equal(r.internalError, false);
  });
  it('returns null for empty or malformed output', () => {
    assert.equal(parseRunnerOutput(''), null);
    assert.equal(parseRunnerOutput('not json'), null);
  });
  it('coerces junk types to safe defaults', () => {
    const r = parseRunnerOutput('{"exitCode":"x","stdout":5,"runtimeMs":-3,"timedOut":"yes"}');
    assert.equal(r.exitCode, null);
    assert.equal(r.stdout, '');
    assert.equal(r.runtimeMs, 0);
    assert.equal(r.timedOut, false);
  });
});

describe('container lifecycle with a fake docker', () => {
  afterEach(() => { delete process.env.FAKE_DOCKER_RM_FAIL_ONCE; });

  it('success: creates, starts with the payload on stdin, and removes the container', async () => {
    const { cfg, state } = fakeDockerEnv('ok');
    const r = await runJob(cfg, 'inst', sampleJob(), new Set());
    assert.equal(r.stdout, 'ran python\n');
    assert.equal(r.internalError, false);
    const s = state();
    assert.deepEqual(s.containers, []);
    const verbs = s.calls.map((c) => c[0]);
    assert.ok(verbs.indexOf('create') < verbs.indexOf('start'));
    assert.equal(verbs.at(-1), 'rm');
    assert.ok(JSON.parse(s.payloads[0]).stdin.includes('SECRET-STDIN-VALUE'), 'payload travels on stdin');
    assert.ok(!JSON.stringify(s.calls).includes('SECRET-STDIN-VALUE'), 'but never on a command line');
  });

  it('timeout: kills the container, reports a time limit, and still removes it', async () => {
    const { cfg, state } = fakeDockerEnv('hang');
    const t0 = Date.now();
    const r = await runJob({ ...cfg, startupAllowanceMs: 300 }, 'inst', sampleJob({ timeLimitMs: 200 }), new Set());
    assert.equal(r.timedOut, true);
    assert.equal(r.internalError, false);
    assert.ok(Date.now() - t0 < 5000);
    const s = state();
    assert.ok(s.calls.some((c) => c[0] === 'kill'));
    assert.deepEqual(s.containers, []);
  });

  it('crash: reports an internal error and still removes the container', async () => {
    const { cfg, state } = fakeDockerEnv('crash');
    const r = await runJob(cfg, 'inst', sampleJob(), new Set());
    assert.equal(r.internalError, true);
    assert.deepEqual(state().containers, []);
  });

  it('out of memory: reports memory exceeded and removes the container', async () => {
    const { cfg, state } = fakeDockerEnv('oom');
    const r = await runJob(cfg, 'inst', sampleJob(), new Set());
    assert.equal(r.memoryExceeded, true);
    assert.equal(r.internalError, false);
    assert.deepEqual(state().containers, []);
  });

  it('create failure: reports an internal error and attempts cleanup anyway', async () => {
    const { cfg, state } = fakeDockerEnv('create-fail');
    const r = await runJob(cfg, 'inst', sampleJob(), new Set());
    assert.equal(r.internalError, true);
    assert.ok(state().calls.some((c) => c[0] === 'rm'));
  });

  it('retries removal once when the first attempt fails', async () => {
    const { cfg, state } = fakeDockerEnv('ok', { FAKE_DOCKER_RM_FAIL_ONCE: '1' });
    await runJob(cfg, 'inst', sampleJob(), new Set());
    const rms = state().calls.filter((c) => c[0] === 'rm');
    assert.equal(rms.length, 2);
    assert.deepEqual(state().containers, []);
  });

  it('tracks active containers while a job runs and clears them afterwards', async () => {
    const { cfg } = fakeDockerEnv('ok');
    const active = new Set();
    await runJob(cfg, 'inst', sampleJob(), active);
    assert.equal(active.size, 0);
  });
});

describe('sweeper', () => {
  it('removes leftover containers but keeps ones that are still running a job', async () => {
    const { cfg, state, statePath } = fakeDockerEnv('ok');
    fs.writeFileSync(statePath, JSON.stringify({ containers: ['lw-judge-old1', 'lw-judge-old2', 'lw-judge-live'], calls: [], payloads: [] }));
    const removed = await sweep(cfg, 'inst', new Set(['lw-judge-live']));
    assert.equal(removed, 2);
    assert.deepEqual(state().containers, ['lw-judge-live']);
  });
  it('with includeActive removes everything (used at shutdown and start-up)', async () => {
    const { cfg, state, statePath } = fakeDockerEnv('ok');
    fs.writeFileSync(statePath, JSON.stringify({ containers: ['a', 'b'], calls: [], payloads: [] }));
    await sweep(cfg, 'inst', new Set(['a']), { all: true, includeActive: true });
    assert.deepEqual(state().containers, []);
  });
});
