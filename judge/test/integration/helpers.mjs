import { spawnSync } from 'node:child_process';
import { loadConfig } from '../../src/config.mjs';
import { runJob } from '../../src/docker.mjs';

export const ENABLED = process.env.JUDGE_INTEGRATION === '1';
export const cfg = loadConfig({ JUDGE_TOKEN: 'x'.repeat(32), RUNNER_IMAGE: process.env.RUNNER_IMAGE || 'cfrsi-learn-runner:1', JUDGE_STARTUP_ALLOWANCE_MS: '15000' });

export const dockerAvailable = () => spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8' }).status === 0;
export const imageAvailable = () => spawnSync('docker', ['image', 'inspect', cfg.runnerImage], { encoding: 'utf8' }).status === 0;

export function labeledContainers() {
  const r = spawnSync('docker', ['ps', '-a', '-q', '--filter', 'label=cfrsi-learn.judge=1'], { encoding: 'utf8' });
  return r.stdout.split('\n').filter(Boolean);
}

export const job = (over = {}) => ({ language: 'python', source: '', stdin: '', timeLimitMs: 4000, memoryLimitMb: 128, ...over });
export const run = (j) => runJob(cfg, 'integration', j, new Set());

/** Why a suite is skipped, or false when it can run. Skips are reported, never silently passed. */
export function skipReason() {
  if (!ENABLED) return 'set JUDGE_INTEGRATION=1 to run Docker integration tests';
  if (!dockerAvailable()) return 'Docker daemon not reachable';
  if (!imageAvailable()) return `runner image ${cfg.runnerImage} not built (npm run build:runner)`;
  return false;
}

const why = skipReason();
if (why) console.log(`SKIPPED Docker integration tests: ${why}`);
