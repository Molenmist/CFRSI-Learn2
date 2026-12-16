import type { ExecutionBackend, ExecutionRequest, ExecutionResult } from "@/lib/judge/types";

/**
 * HTTP client for the Phase 3 judge service (see docs/JUDGE_PROTOCOL.md).
 * Returns null when JUDGE_URL is not configured. There is deliberately NO in-process fallback:
 * user code must never run inside the web application process.
 */
export function getJudgeBackend(): ExecutionBackend | null {
  const url = process.env.JUDGE_URL?.trim();
  if (!url) return null;
  const token = process.env.JUDGE_TOKEN?.trim() || "";
  // The judge refuses to start without a token, so a URL without one can never work. Fail loudly in the log.
  if (!token) console.error("[judge] JUDGE_URL is set but JUDGE_TOKEN is empty; the judge will reject every request.");
  return new HttpJudgeBackend(url.replace(/\/+$/, ""), token);
}

const INTERNAL: ExecutionResult = {
  exitCode: null, stdout: "", stderr: "", timedOut: false, memoryExceeded: false,
  compileError: false, internalError: true, runtimeMs: 0, memoryKb: 0,
};

function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
}

export function parseExecutionResult(raw: unknown): ExecutionResult {
  if (!raw || typeof raw !== "object") return INTERNAL;
  const r = raw as Record<string, unknown>;
  return {
    exitCode: typeof r.exitCode === "number" ? r.exitCode : null,
    stdout: typeof r.stdout === "string" ? r.stdout : "",
    stderr: typeof r.stderr === "string" ? r.stderr : "",
    timedOut: r.timedOut === true,
    memoryExceeded: r.memoryExceeded === true,
    compileError: r.compileError === true,
    internalError: r.internalError === true,
    runtimeMs: num(r.runtimeMs),
    memoryKb: num(r.memoryKb),
  };
}

class HttpJudgeBackend implements ExecutionBackend {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async execute(req: ExecutionRequest): Promise<ExecutionResult> {
    // The judge answers 503 when its queue is full. Retry briefly instead of failing the learner's submission.
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await this.once(req);
      if (r !== "BUSY") return r;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
    return INTERNAL;
  }

  private async once(req: ExecutionRequest): Promise<ExecutionResult | "BUSY"> {
    const controller = new AbortController();
    // The judge enforces the real limit. This is only a backstop so a dead judge cannot hang a request.
    const timer = setTimeout(() => controller.abort(), req.timeLimitMs + 15_000);
    try {
      const res = await fetch(`${this.baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
        body: JSON.stringify(req),
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.status === 503) return "BUSY";
      if (res.status === 401) console.error("[judge] the judge rejected JUDGE_TOKEN; make sure the web app and judge use the same value.");
      if (!res.ok) return INTERNAL;
      return parseExecutionResult(await res.json());
    } catch {
      return INTERNAL;
    } finally {
      clearTimeout(timer);
    }
  }
}
