// All configuration comes from environment variables. Defaults are conservative.
function int(name, fallback, min, max) {
  const raw = process.env[name];
  const n = raw === undefined || raw === '' ? fallback : Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) throw new Error(`${name} must be an integer`);
  return Math.min(max, Math.max(min, n));
}

export function loadConfig(env = process.env) {
  const saved = process.env;
  process.env = env;
  try {
    const token = (env.JUDGE_TOKEN || '').trim();
    return {
      token,
      host: env.JUDGE_HOST || '127.0.0.1',
      port: int('JUDGE_PORT', 4000, 1, 65535),
      dockerBin: env.DOCKER_BIN || 'docker',
      runnerImage: env.RUNNER_IMAGE || 'cfrsi-learn-runner:1',
      // Concurrency: at most this many containers run at once. Extra jobs wait in a bounded queue.
      maxConcurrent: int('JUDGE_MAX_CONCURRENT', 4, 1, 64),
      maxQueue: int('JUDGE_MAX_QUEUE', 32, 0, 1000),
      // Hard ceilings. Requests asking for more are clamped, never honoured.
      maxTimeMs: int('JUDGE_MAX_TIME_MS', 10_000, 100, 60_000),
      maxMemoryMb: int('JUDGE_MAX_MEMORY_MB', 512, 16, 4096),
      // The runner process itself needs memory. It is added to the container limit, not to the user's budget.
      runnerOverheadMb: int('JUDGE_RUNNER_OVERHEAD_MB', 64, 16, 512),
      pidsLimit: int('JUDGE_PIDS_LIMIT', 64, 8, 512),
      cpus: env.JUDGE_CPUS || '1',
      tmpfsMb: int('JUDGE_TMPFS_MB', 16, 1, 256),
      fileSizeMb: int('JUDGE_FILE_SIZE_MB', 8, 1, 256),
      outputCapBytes: int('JUDGE_OUTPUT_CAP_BYTES', 1_048_576, 1024, 16_777_216),
      // Request limits.
      maxBodyBytes: int('JUDGE_MAX_BODY_BYTES', 8_388_608, 1024, 67_108_864),
      maxSourceBytes: int('JUDGE_MAX_SOURCE_BYTES', 65_536, 1024, 1_048_576),
      maxStdinBytes: int('JUDGE_MAX_STDIN_BYTES', 4_194_304, 0, 33_554_432),
      // Extra time on top of the user's limit for container start-up and teardown before the judge force-kills.
      startupAllowanceMs: int('JUDGE_STARTUP_ALLOWANCE_MS', 8_000, 1000, 60_000),
      sweepIntervalMs: int('JUDGE_SWEEP_INTERVAL_MS', 60_000, 1000, 3_600_000),
      // Set to 1 when this is the only judge using this Docker daemon: leftovers from a crashed
      // previous run are then removed at start-up.
      removeAllLabeledAtStart: env.JUDGE_REMOVE_ALL_AT_START !== '0',
    };
  } finally {
    process.env = saved;
  }
}
