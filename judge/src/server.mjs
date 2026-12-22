import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { loadConfig } from './config.mjs';
import { validateRequest, ValidationError } from './validate.mjs';
import { Limiter, QueueFullError } from './limiter.mjs';
import { runJob, sweep, dock } from './docker.mjs';
import { log } from './log.mjs';

export function tokenMatches(provided, expected) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // Compare fixed-length digests' worth of bytes without leaking length through early return.
  if (a.length !== b.length) {
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

function send(res, status, body, extra = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), 'Cache-Control': 'no-store', ...extra });
  res.end(data);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let rejected = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        // Stop buffering immediately. The caller answers 413 and then closes the connection.
        if (!rejected) { rejected = true; chunks.length = 0; reject(Object.assign(new Error('Body too large.'), { status: 413 })); }
        return;
      }
      if (!rejected) chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createServer(cfg, deps = {}) {
  const instanceId = randomBytes(6).toString('hex');
  const active = new Set();
  const limiter = new Limiter(cfg.maxConcurrent, cfg.maxQueue);
  const run = deps.runJob || runJob;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://judge');
    try {
      if (req.method === 'GET' && url.pathname === '/health') {
        const docker = await dock(cfg, ['version', '--format', '{{.Server.Version}}'], { timeoutMs: 5000 });
        return send(res, docker.code === 0 ? 200 : 503, { ok: docker.code === 0, docker: docker.code === 0, running: limiter.running, queued: limiter.waiting.length });
      }
      if (req.method === 'POST' && url.pathname === '/execute') {
        const auth = req.headers.authorization || '';
        const provided = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        if (!tokenMatches(provided, cfg.token)) return send(res, 401, { error: 'Unauthorized.' });
        let body;
        try {
          body = JSON.parse(await readBody(req, cfg.maxBodyBytes));
        } catch (e) {
          if (e && e.status === 413) {
            res.on('finish', () => req.destroy());
            return send(res, 413, { error: 'Body too large.' }, { Connection: 'close' });
          }
          return send(res, 400, { error: 'Body must be valid JSON.' });
        }
        let job;
        try {
          job = validateRequest(body, cfg);
        } catch (e) {
          if (e instanceof ValidationError) return send(res, 400, { error: e.message });
          throw e;
        }
        const jobId = randomBytes(4).toString('hex');
        const queuedAt = Date.now();
        let result;
        try {
          result = await limiter.run(async () => {
            const waitMs = Date.now() - queuedAt;
            const r = await run(cfg, instanceId, job, active);
            log({ event: 'job', jobId, language: job.language, sourceBytes: Buffer.byteLength(job.source), stdinBytes: Buffer.byteLength(job.stdin), exitCode: r.exitCode, timedOut: r.timedOut, memoryExceeded: r.memoryExceeded, compileError: r.compileError, internalError: r.internalError, runtimeMs: r.runtimeMs, memoryKb: r.memoryKb, queueWaitMs: waitMs, totalMs: Date.now() - queuedAt });
            return r;
          });
        } catch (e) {
          if (e instanceof QueueFullError) return send(res, 503, { error: 'Judge is busy. Try again shortly.' }, { 'Retry-After': '2' });
          throw e;
        }
        return send(res, 200, result);
      }
      return send(res, 404, { error: 'Not found.' });
    } catch {
      log({ event: 'error', reason: 'unhandled' }); // never log the error object: it could carry request data
      return send(res, 500, { error: 'Internal error.' });
    }
  });
  server.requestTimeout = 120_000;
  server.headersTimeout = 15_000;
  return { server, instanceId, active, limiter };
}

// Entry point (skipped when imported by tests).
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain && !process.env.JUDGE_NO_AUTOSTART) {
  const cfg = loadConfig();
  if (!cfg.token || cfg.token.length < 16) {
    console.error('JUDGE_TOKEN must be set to a secret of at least 16 characters. Refusing to start.');
    process.exit(1);
  }
  const { server, instanceId, active } = createServer(cfg);
  const removed = cfg.removeAllLabeledAtStart ? await sweep(cfg, instanceId, active, { all: true, includeActive: true }) : 0;
  log({ event: 'start', count: removed, port: cfg.port, host: cfg.host });
  const timer = setInterval(() => { void sweep(cfg, instanceId, active).then((n) => { if (n) log({ event: 'sweep', count: n }); }); }, cfg.sweepIntervalMs);
  timer.unref();
  server.listen(cfg.port, cfg.host);
  const shutdown = async () => {
    server.close();
    await sweep(cfg, instanceId, active, { includeActive: true });
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
