import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../../src/config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** A config whose "docker" is node running the fake CLI. Returns the config and helpers to read the fake's state. */
export function fakeDockerEnv(mode = 'ok', extraEnv = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lw-fake-docker-'));
  const statePath = path.join(dir, 'state.json');
  process.env.FAKE_DOCKER_STATE = statePath;
  process.env.FAKE_DOCKER_MODE = mode;
  for (const [k, v] of Object.entries(extraEnv)) process.env[k] = v;
  const cfg = { ...loadConfig({ JUDGE_TOKEN: 'x'.repeat(32) }), dockerBin: process.execPath, dockerArgsPrefix: [path.join(here, 'fake-docker.mjs')], startupAllowanceMs: 400 };
  const state = () => (fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { containers: [], calls: [], payloads: [] });
  return { cfg, state, statePath };
}

export const sampleJob = (over = {}) => ({ language: 'python', source: 'print(1)', stdin: 'SECRET-STDIN-VALUE', timeLimitMs: 300, memoryLimitMb: 128, ...over });
