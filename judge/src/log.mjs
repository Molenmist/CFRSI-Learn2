// Structured logging with a strict allow-list. Source code, stdin, stdout and stderr can never be logged
// because only the keys below are ever copied into a log line, and values must be primitives.
const ALLOWED = new Set([
  'event', 'jobId', 'language', 'sourceBytes', 'stdinBytes', 'verdict', 'exitCode', 'timedOut', 'memoryExceeded',
  'compileError', 'internalError', 'runtimeMs', 'memoryKb', 'queueWaitMs', 'totalMs', 'status', 'reason', 'count',
  'containers', 'port', 'host',
]);

export function toLogLine(fields, now = new Date()) {
  const out = { t: now.toISOString() };
  for (const [k, v] of Object.entries(fields)) {
    if (!ALLOWED.has(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 120);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
  }
  return JSON.stringify(out);
}

export const log = (fields) => console.log(toLogLine(fields));
