// Cross-platform launcher for the Docker integration tests (no shell-specific env syntax).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', path.join(here, 'integration', 'languages.test.mjs'), path.join(here, 'integration', 'security.test.mjs'), path.join(here, 'integration', 'cleanup.test.mjs')], {
  stdio: 'inherit',
  env: { ...process.env, JUDGE_INTEGRATION: '1' },
});
process.exit(r.status ?? 1);
