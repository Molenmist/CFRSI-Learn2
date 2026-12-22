import type { ExecutionBackend, ExecutionRequest, ExecutionResult } from "@/lib/judge/types";

export const okResult = (stdout: string, over: Partial<ExecutionResult> = {}): ExecutionResult => ({
  exitCode: 0,
  stdout,
  stderr: "",
  timedOut: false,
  memoryExceeded: false,
  compileError: false,
  internalError: false,
  runtimeMs: 10,
  memoryKb: 2048,
  ...over,
});

/**
 * Test double for the judge. It exists ONLY in tests so verdict logic can be exercised for every status.
 * It does not run any code. The real backend is the Phase 3 judge service.
 */
export class FakeBackend implements ExecutionBackend {
  calls: ExecutionRequest[] = [];
  constructor(private respond: (req: ExecutionRequest, call: number) => ExecutionResult | Promise<ExecutionResult>) {}
  async execute(req: ExecutionRequest): Promise<ExecutionResult> {
    this.calls.push(req);
    return this.respond(req, this.calls.length - 1);
  }
}
