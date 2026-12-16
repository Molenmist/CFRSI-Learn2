import { normalizeOutput } from "@/lib/quiz/scoring";
import type {
  ClientTestResult,
  ExecutionBackend,
  ExecutionResult,
  JudgeLanguage,
  JudgeOutcome,
  SubmissionVerdict,
  TestToRun,
} from "@/lib/judge/types";

const MAX_ACTUAL_CHARS = 2000;
const MAX_STDERR_CHARS = 1000;
const MAX_COMPILE_CHARS = 1500;

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) + "\n[truncated]" : value;
}

/** Decides the verdict for one execution. Order matters: infrastructure first, then user-program failures. */
export function classifyExecution(exec: ExecutionResult, expected: string): SubmissionVerdict {
  if (exec.internalError) return "INTERNAL_ERROR";
  if (exec.compileError) return "COMPILATION_ERROR";
  if (exec.timedOut) return "TIME_LIMIT_EXCEEDED";
  if (exec.memoryExceeded) return "MEMORY_LIMIT_EXCEEDED";
  if (exec.exitCode !== 0) return "RUNTIME_ERROR";
  return normalizeOutput(exec.stdout) === normalizeOutput(expected) ? "ACCEPTED" : "WRONG_ANSWER";
}

export interface JudgeParams {
  backend: ExecutionBackend;
  language: JudgeLanguage;
  source: string;
  tests: TestToRun[];
  timeLimitMs: number;
  memoryLimitMb: number;
}

/**
 * Runs tests in order and stops at the first failure (remaining tests are NOT_RUN).
 * Hidden tests never produce `detail`, so hidden input, expected output, stdout and stderr cannot reach a client.
 */
export async function judgeTests(p: JudgeParams): Promise<JudgeOutcome> {
  const ordered = p.tests.slice().sort((a, b) => a.index - b.index);
  const out: ClientTestResult[] = [];
  let status: SubmissionVerdict = "ACCEPTED";
  let passed = 0;
  let runtimeMs = 0;
  let memoryKb = 0;
  let compileMessage: string | null = null;
  let failed = false;

  for (const t of ordered) {
    if (failed) {
      out.push({ index: t.index, isPublic: t.isPublic, status: "NOT_RUN", runtimeMs: 0, memoryKb: 0 });
      continue;
    }
    let exec: ExecutionResult;
    try {
      exec = await p.backend.execute({
        language: p.language,
        source: p.source,
        stdin: t.input,
        timeLimitMs: p.timeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
      });
    } catch {
      exec = { exitCode: null, stdout: "", stderr: "", timedOut: false, memoryExceeded: false, compileError: false, internalError: true, runtimeMs: 0, memoryKb: 0 };
    }
    const verdict = classifyExecution(exec, t.expected);
    runtimeMs = Math.max(runtimeMs, exec.runtimeMs);
    memoryKb = Math.max(memoryKb, exec.memoryKb);
    const row: ClientTestResult = { index: t.index, isPublic: t.isPublic, status: verdict, runtimeMs: exec.runtimeMs, memoryKb: exec.memoryKb };
    if (t.isPublic) {
      row.detail = { input: t.input, expected: t.expected, actual: clip(exec.stdout, MAX_ACTUAL_CHARS), stderr: clip(exec.stderr, MAX_STDERR_CHARS) };
    }
    out.push(row);
    if (verdict === "ACCEPTED") {
      passed++;
    } else {
      status = verdict;
      failed = true;
      // Compilation happens before any input is read, so its message cannot contain test data.
      if (verdict === "COMPILATION_ERROR") compileMessage = clip(exec.stderr, MAX_COMPILE_CHARS);
    }
  }
  return { status, passedTests: passed, totalTests: ordered.length, runtimeMs, memoryKb, compileMessage, tests: out };
}

/** What is persisted on Submission.testResults: verdicts only, no input, output or stderr. */
export function toStoredResults(tests: ClientTestResult[]) {
  return tests.map((t) => ({ index: t.index, isPublic: t.isPublic, status: t.status, runtimeMs: t.runtimeMs, memoryKb: t.memoryKb }));
}
