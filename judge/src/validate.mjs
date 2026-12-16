// Hand-written request validation so the judge has no dependencies.
export const LANGUAGES = ['javascript', 'python', 'sql'];
const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$/;
export const MAX_FILES = 8;

export class ValidationError extends Error {}

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** Returns a clean, clamped job object or throws ValidationError. Unknown fields are dropped. */
export function validateRequest(body, cfg) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Body must be a JSON object.');
  const { language, source, stdin, timeLimitMs, memoryLimitMb, files, entry } = body;
  if (!LANGUAGES.includes(language)) throw new ValidationError('Unsupported language.');
  if (typeof source !== 'string') throw new ValidationError('source must be a string.');
  if (Buffer.byteLength(source) > cfg.maxSourceBytes) throw new ValidationError('source is too large.');
  const stdinStr = stdin === undefined ? '' : stdin;
  if (typeof stdinStr !== 'string') throw new ValidationError('stdin must be a string.');
  if (Buffer.byteLength(stdinStr) > cfg.maxStdinBytes) throw new ValidationError('stdin is too large.');
  if (!isInt(timeLimitMs) || timeLimitMs < 1) throw new ValidationError('timeLimitMs must be a positive integer.');
  if (!isInt(memoryLimitMb) || memoryLimitMb < 1) throw new ValidationError('memoryLimitMb must be a positive integer.');

  let cleanFiles;
  let cleanEntry;
  if (files !== undefined) {
    if (!Array.isArray(files) || files.length < 1 || files.length > MAX_FILES) throw new ValidationError(`files must hold 1 to ${MAX_FILES} entries.`);
    const seen = new Set();
    let total = 0;
    cleanFiles = files.map((f) => {
      if (!f || typeof f.name !== 'string' || typeof f.content !== 'string') throw new ValidationError('Each file needs a name and content.');
      if (!FILE_NAME.test(f.name) || f.name.includes('..')) throw new ValidationError('Invalid file name.');
      if (seen.has(f.name)) throw new ValidationError('Duplicate file name.');
      seen.add(f.name);
      total += Buffer.byteLength(f.content);
      return { name: f.name, content: f.content };
    });
    if (total > cfg.maxSourceBytes) throw new ValidationError('Files are too large.');
    if (typeof entry !== 'string' || !seen.has(entry)) throw new ValidationError('entry must name one of the files.');
    cleanEntry = entry;
  }

  return {
    language,
    source,
    stdin: stdinStr,
    timeLimitMs: Math.min(cfg.maxTimeMs, Math.max(100, timeLimitMs)),
    memoryLimitMb: Math.min(cfg.maxMemoryMb, Math.max(16, memoryLimitMb)),
    ...(cleanFiles ? { files: cleanFiles, entry: cleanEntry } : {}),
  };
}
