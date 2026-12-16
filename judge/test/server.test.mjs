import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, tokenMatches } from '../src/server.mjs';
import { loadConfig } from '../src/config.mjs';
import { validateRequest, ValidationError } from '../src/validate.mjs';
import { toLogLine } from '../src/log.mjs';
import { Limiter, QueueFullError } from '../src/limiter.mjs';

process.env.JUDGE_NO_AUTOSTART = '1';
const TOKEN = 'a-long-test-token-1234567890';
const cfg = loadConfig({ JUDGE_TOKEN: TOKEN, JUDGE_MAX_TIME_MS: '5000', JUDGE_MAX_MEMORY_MB: '256', JUDGE_MAX_CONCURRENT: '1', JUDGE_MAX_QUEUE: '0', JUDGE_MAX_SOURCE_BYTES: '2048', JUDGE_MAX_BODY_BYTES: '8192' });
const good = { language: 'python', source: 'print(1)', stdin: '', timeLimitMs: 1000, memoryLimitMb: 64 };

describe('validateRequest', () => {
  it('accepts a good request and clamps limits to the configured ceilings', () => {
    const j = validateRequest({ ...good, timeLimitMs: 999999, memoryLimitMb: 99999 }, cfg);
    assert.equal(j.timeLimitMs, 5000);
    assert.equal(j.memoryLimitMb, 256);
  });
  it('rejects unsupported languages, wrong types and oversize input', () => {
    for (const bad of [{ language: 'cobol' }, { source: 5 }, { stdin: 5 }, { source: 'x'.repeat(3000) }, { timeLimitMs: 0 }, { memoryLimitMb: 1.5 }]) {
      assert.throws(() => validateRequest({ ...good, ...bad }, cfg), ValidationError);
    }
    assert.throws(() => validateRequest(null, cfg), ValidationError);
    assert.throws(() => validateRequest([], cfg), ValidationError);
  });
  it('drops unknown fields', () => {
    assert.equal('network' in validateRequest({ ...good, network: true, image: 'evil' }, cfg), false);
  });
  it('validates multi-file projects: names, count, entry, size', () => {
    const files = [{ name: 'a.js', content: 'x' }];
    assert.equal(validateRequest({ ...good, language: 'javascript', files, entry: 'a.js' }, cfg).entry, 'a.js');
    for (const bad of [
      { files: [{ name: '../a.js', content: 'x' }], entry: '../a.js' },
      { files: [{ name: 'a/b.js', content: 'x' }], entry: 'a/b.js' },
      { files: [{ name: '.hidden', content: 'x' }], entry: '.hidden' },
      { files: files, entry: 'missing.js' },
      { files: [], entry: 'a.js' },
      { files: [...files, ...files], entry: 'a.js' },
      { files: Array.from({ length: 9 }, (_, i) => ({ name: `f${i}.js`, content: '' })), entry: 'f0.js' },
      { files: [{ name: 'a.js', content: 'x'.repeat(3000) }], entry: 'a.js' },
    ]) assert.throws(() => validateRequest({ ...good, ...bad }, cfg), ValidationError);
  });
});

describe('log redaction', () => {
  it('never emits source, stdin, stdout or stderr, even if passed in', () => {
    const line = toLogLine({ event: 'job', language: 'python', source: 'SECRET-SOURCE', stdin: 'SECRET-INPUT', stdout: 'SECRET-OUT', stderr: 'SECRET-ERR', files: [{ content: 'SECRET-FILE' }], sourceBytes: 12, runtimeMs: 4 });
    assert.ok(!line.includes('SECRET'));
    assert.match(line, /"sourceBytes":12/);
  });
  it('drops non-primitive values and truncates long strings', () => {
    const line = JSON.parse(toLogLine({ event: 'x'.repeat(500), reason: { nested: 'SECRET' } }));
    assert.equal(line.event.length, 120);
    assert.equal('reason' in line, false);
  });
});

describe('limiter', () => {
  it('runs at most N tasks at once and refuses work beyond the queue', async () => {
    const l = new Limiter(2, 1);
    let running = 0;
    let peak = 0;
    const task = () => async () => { running++; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 30)); running--; };
    const results = await Promise.allSettled([l.run(task()), l.run(task()), l.run(task()), l.run(task())]);
    assert.equal(peak, 2);
    assert.equal(results.filter((r) => r.status === 'rejected' && r.reason instanceof QueueFullError).length, 1);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
    assert.equal(l.running, 0);
  });
  it('releases the slot when a task throws', async () => {
    const l = new Limiter(1, 0);
    await assert.rejects(l.run(async () => { throw new Error('x'); }));
    await l.run(async () => 1);
  });
});

describe('tokenMatches', () => {
  it('accepts only the exact token', () => {
    assert.equal(tokenMatches(TOKEN, TOKEN), true);
    assert.equal(tokenMatches(TOKEN + 'x', TOKEN), false);
    assert.equal(tokenMatches('', TOKEN), false);
    assert.equal(tokenMatches('b'.repeat(TOKEN.length), TOKEN), false);
  });
});

describe('HTTP server', () => {
  let srv;
  let base;
  const calls = [];
  let release;
  before(async () => {
    const fakeRun = async (_cfg, _id, job) => {
      calls.push(job);
      if (job.stdin === 'SLOW') await new Promise((r) => { release = r; });
      return { exitCode: 0, stdout: 'ok', stderr: '', timedOut: false, memoryExceeded: false, compileError: false, internalError: false, runtimeMs: 1, memoryKb: 1 };
    };
    srv = createServer(cfg, { runJob: fakeRun });
    await new Promise((r) => srv.server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.server.address().port}`;
  });
  after(() => srv.server.close());
  const post = (body, headers = {}) => fetch(`${base}/execute`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const auth = { Authorization: `Bearer ${TOKEN}` };

  it('rejects a missing or wrong token with 401 and does not run anything', async () => {
    const before = calls.length;
    assert.equal((await post(good)).status, 401);
    assert.equal((await post(good, { Authorization: 'Bearer nope' })).status, 401);
    assert.equal(calls.length, before);
  });
  it('rejects invalid JSON and invalid requests with 400', async () => {
    assert.equal((await post('{not json', auth)).status, 400);
    assert.equal((await post({ ...good, language: 'cobol' }, auth)).status, 400);
  });
  it('rejects an oversize body with 413', async () => {
    assert.equal((await post({ ...good, stdin: 'x'.repeat(20000) }, auth)).status, 413);
  });
  it('runs a valid job and returns the protocol fields', async () => {
    const res = await post(good, auth);
    assert.equal(res.status, 200);
    const body = await res.json();
    for (const k of ['exitCode', 'stdout', 'stderr', 'timedOut', 'memoryExceeded', 'compileError', 'internalError', 'runtimeMs', 'memoryKb']) assert.ok(k in body, k);
  });
  it('clamps requested limits before they reach the runner', async () => {
    await post({ ...good, timeLimitMs: 900000, memoryLimitMb: 90000 }, auth);
    const last = calls.at(-1);
    assert.equal(last.timeLimitMs, 5000);
    assert.equal(last.memoryLimitMb, 256);
  });
  it('answers 503 with Retry-After when the queue is full', async () => {
    const slow = post({ ...good, stdin: 'SLOW' }, auth);
    await new Promise((r) => setTimeout(r, 100));
    const refused = await post(good, auth);
    assert.equal(refused.status, 503);
    assert.equal(refused.headers.get('retry-after'), '2');
    release();
    assert.equal((await slow).status, 200);
  });
  it('serves 404 for unknown routes and never exposes the token in responses', async () => {
    const res = await fetch(`${base}/nope`);
    assert.equal(res.status, 404);
    assert.ok(!(await res.text()).includes(TOKEN));
  });
  it('does not log request contents', async () => {
    const lines = [];
    const orig = console.log;
    console.log = (l) => lines.push(String(l));
    try { await post({ ...good, source: 'print("SECRET-PROGRAM")', stdin: 'SECRET-STDIN' }, auth); } finally { console.log = orig; }
    assert.ok(lines.length > 0);
    assert.ok(!lines.join('\n').includes('SECRET'));
  });
});
