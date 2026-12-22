import type { ExecutionResult } from "@/lib/judge/types";

export type PlaygroundStatus = "OK" | "COMPILE_ERROR" | "RUNTIME_ERROR" | "TIME_LIMIT" | "MEMORY_LIMIT" | "INTERNAL_ERROR";

/** Same precedence as the problem judge: infrastructure first, then compile, time, memory, exit code. */
export function playgroundStatus(r: ExecutionResult): PlaygroundStatus {
  if (r.internalError) return "INTERNAL_ERROR";
  if (r.compileError) return "COMPILE_ERROR";
  if (r.timedOut) return "TIME_LIMIT";
  if (r.memoryExceeded) return "MEMORY_LIMIT";
  if (r.exitCode !== 0) return "RUNTIME_ERROR";
  return "OK";
}
