import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { job, run, skipReason } from './helpers.mjs';

describe('sample programs run in real containers', { skip: skipReason() }, () => {
  it('JavaScript (Node)', async () => {
    const r = await run(job({ language: 'javascript', source: "const n=Number(require('fs').readFileSync(0,'utf8'));console.log(n*n)", stdin: '12\n' }));
    assert.equal(r.stdout.trim(), '144');
    assert.equal(r.exitCode, 0);
    assert.equal(r.internalError, false);
    assert.ok(r.runtimeMs >= 0);
  });
  it('Python', async () => {
    const r = await run(job({ source: 'print(sum(map(int, input().split())))', stdin: '1 2 3\n' }));
    assert.equal(r.stdout.trim(), '6');
    assert.equal(r.exitCode, 0);
  });
  it('SQL (in-memory SQLite)', async () => {
    const r = await run(job({ language: 'sql', stdin: 'CREATE TABLE t(a,b); INSERT INTO t VALUES (1,NULL);', source: 'SELECT a,b FROM t;' }));
    assert.equal(r.stdout, 'a|b\n1|NULL\n');
  });
  it('reports compile errors and runtime errors differently', async () => {
    assert.equal((await run(job({ language: 'javascript', source: 'let = ;' }))).compileError, true);
    const rt = await run(job({ source: '1/0' }));
    assert.equal(rt.compileError, false);
    assert.notEqual(rt.exitCode, 0);
  });
  it('enforces the time limit', async () => {
    const r = await run(job({ source: 'while True: pass', timeLimitMs: 500 }));
    assert.equal(r.timedOut, true);
  });
});
