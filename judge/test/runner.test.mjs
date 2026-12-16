// Tests the in-container runner directly on this machine (no Docker). They prove language handling, limits and
// result classification. Isolation itself (network, filesystem, memory, processes) is proven by the Docker
// integration tests in test/integration.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-runner-test-'));
process.env.RUNNER_NO_AUTOSTART = '1';
process.env.RUNNER_WORKDIR = work;
process.env.RUNNER_OUTPUT_CAP = '100000';
process.env.RUNNER_SQL_SCRIPT = path.join(here, '..', 'runner', 'sql_runner.py');
const { execute } = await import('../runner/runner.mjs');

const job = (over) => ({ language: 'javascript', source: '', stdin: '', timeLimitMs: 3000, memoryLimitMb: 128, ...over });

describe('javascript', () => {
  it('runs a program and captures stdout and stdin', async () => {
    const r = await execute(job({ source: "const s=require('fs').readFileSync(0,'utf8').trim(); console.log(Number(s)*2)", stdin: '21\n' }));
    assert.equal(r.stdout.trim(), '42');
    assert.equal(r.exitCode, 0);
    assert.equal(r.compileError, false);
    assert.equal(r.timedOut, false);
  });
  it('reports a syntax error as a compile error', async () => {
    const r = await execute(job({ source: 'let = ;' }));
    assert.equal(r.compileError, true);
    assert.notEqual(r.exitCode, 0);
  });
  it('reports a thrown error as a runtime error, not a compile error', async () => {
    const r = await execute(job({ source: "throw new Error('boom')" }));
    assert.equal(r.compileError, false);
    assert.notEqual(r.exitCode, 0);
    assert.match(r.stderr, /boom/);
  });
  it('kills an infinite loop at the wall-clock limit', async () => {
    const started = Date.now();
    const r = await execute(job({ source: 'while(true){}', timeLimitMs: 300 }));
    assert.equal(r.timedOut, true);
    assert.equal(r.exitCode, null);
    assert.ok(Date.now() - started < 3000, 'must not hang');
  });
  it('caps runaway output and stops the program', async () => {
    const r = await execute(job({ source: "while(true){process.stdout.write('x'.repeat(65536))}", timeLimitMs: 5000 }));
    assert.ok(r.stdout.length <= 100000);
    assert.match(r.stderr, /Output limit exceeded/);
    assert.equal(r.exitCode, null);
    assert.equal(r.timedOut, false);
  });
  it('runs multi-file projects from the named entry file', async () => {
    const r = await execute(job({
      source: '', files: [{ name: 'util.js', content: 'module.exports = (a,b)=>a+b;' }, { name: 'app.js', content: "console.log(require('./util.js')(2,3))" }], entry: 'app.js',
    }));
    assert.equal(r.stdout.trim(), '5');
  });
  it('rejects path traversal in file names', async () => {
    const r = await execute(job({ source: '', files: [{ name: '../evil.js', content: 'x' }], entry: '../evil.js' }));
    assert.equal(r.exitCode, null);
    assert.match(r.stderr, /Invalid file name/);
    assert.equal(fs.existsSync(path.join(work, '..', 'evil.js')), false);
  });
});

describe('python', () => {
  it('runs a program with stdin', async () => {
    const r = await execute(job({ language: 'python', source: 'a,b=map(int,input().split())\nprint(a+b)', stdin: '2 3\n' }));
    assert.equal(r.stdout.trim(), '5');
    assert.equal(r.exitCode, 0);
  });
  it('reports a syntax error as a compile error', async () => {
    const r = await execute(job({ language: 'python', source: 'def (:\n' }));
    assert.equal(r.compileError, true);
  });
  it('reports an exception as a runtime error', async () => {
    const r = await execute(job({ language: 'python', source: '1/0' }));
    assert.equal(r.compileError, false);
    assert.notEqual(r.exitCode, 0);
    assert.match(r.stderr, /ZeroDivisionError/);
  });
  it('times out an infinite loop', async () => {
    const r = await execute(job({ language: 'python', source: 'while True: pass', timeLimitMs: 300 }));
    assert.equal(r.timedOut, true);
  });
  it('does not write bytecode or leave files behind', async () => {
    await execute(job({ language: 'python', source: 'open("x.txt","w").write("hi")' }));
    assert.deepEqual(fs.readdirSync(work).filter((n) => n.startsWith('job-')), []);
  });
});

describe('sql (in-memory SQLite)', () => {
  const setup = 'CREATE TABLE t(id INTEGER, name TEXT); INSERT INTO t VALUES (1,\'a\'),(2,NULL);';
  it('prints a header and rows with NULL spelled out', async () => {
    const r = await execute(job({ language: 'sql', stdin: setup, source: 'SELECT id, name FROM t ORDER BY id;' }));
    assert.equal(r.stdout, 'id|name\n1|a\n2|NULL\n');
    assert.equal(r.exitCode, 0);
  });
  it('lets the query create its own tables', async () => {
    const r = await execute(job({ language: 'sql', source: 'CREATE TABLE x(v); INSERT INTO x VALUES (7); SELECT v FROM x;' }));
    assert.equal(r.stdout, 'v\n7\n');
  });
  it('treats a syntax error as a compile error', async () => {
    const r = await execute(job({ language: 'sql', source: 'SELEC 1;' }));
    assert.equal(r.compileError, true);
  });
  it('treats a missing table as a runtime error', async () => {
    const r = await execute(job({ language: 'sql', source: 'SELECT * FROM nope;' }));
    assert.equal(r.compileError, false);
    assert.notEqual(r.exitCode, 0);
  });
  it('blocks ATTACH, so the host filesystem cannot be reached through SQLite', async () => {
    const target = path.join(work, 'attached.db');
    const r = await execute(job({ language: 'sql', source: `ATTACH DATABASE '${target}' AS x; CREATE TABLE x.t(a);` }));
    assert.notEqual(r.exitCode, 0);
    assert.match(r.stderr, /not authorized/i);
    assert.equal(fs.existsSync(target), false);
  });
  it('blocks PRAGMA', async () => {
    const r = await execute(job({ language: 'sql', source: 'PRAGMA writable_schema = 1;' }));
    assert.notEqual(r.exitCode, 0);
  });
  it('times out a runaway recursive query', async () => {
    const r = await execute(job({ language: 'sql', timeLimitMs: 400, source: 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) SELECT count(*) FROM c;' }));
    assert.equal(r.timedOut, true);
  });
});
