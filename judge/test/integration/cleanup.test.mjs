import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cfg, job, run, skipReason, labeledContainers } from './helpers.mjs';
import { sweep } from '../../src/docker.mjs';

describe('cleanup: no leftover containers', { skip: skipReason() }, () => {
  it('after a successful run', async () => {
    await run(job({ source: 'print(1)' }));
    assert.deepEqual(labeledContainers(), []);
  });

  it('after a timeout', async () => {
    const r = await run(job({ source: 'while True: pass', timeLimitMs: 500 }));
    assert.equal(r.timedOut, true);
    assert.deepEqual(labeledContainers(), []);
  });

  it('after a runtime crash', async () => {
    await run(job({ source: 'raise SystemExit(3)' }));
    assert.deepEqual(labeledContainers(), []);
  });

  it('after the container is killed from outside mid-run', async () => {
    const pending = run(job({ source: 'import time\ntime.sleep(30)', timeLimitMs: 20_000 }));
    await new Promise((r) => setTimeout(r, 2500));
    const ids = labeledContainers();
    assert.ok(ids.length >= 1, 'container should be running');
    for (const id of ids) spawnSync('docker', ['kill', id]);
    await pending;
    assert.deepEqual(labeledContainers(), []);
  });

  it('after many parallel jobs', async () => {
    await Promise.all(Array.from({ length: 6 }, (_, i) => run(job({ source: `print(${i})` }))));
    assert.deepEqual(labeledContainers(), []);
  });

  it('the sweeper removes containers left by a crashed judge', async () => {
    const created = spawnSync('docker', ['create', '--label', 'cfrsi-learn.judge=1', '--name', 'lw-judge-orphan-test', cfg.runnerImage], { encoding: 'utf8' });
    assert.equal(created.status, 0, created.stderr);
    assert.equal(labeledContainers().length, 1);
    await sweep(cfg, 'integration', new Set(), { all: true, includeActive: true });
    assert.deepEqual(labeledContainers(), []);
  });
});
