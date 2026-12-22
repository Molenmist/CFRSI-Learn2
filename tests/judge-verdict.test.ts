import { describe, expect, it } from "vitest";
import { classifyExecution, judgeTests, toStoredResults } from "@/lib/judge/verdict";
import type { SubmissionVerdict, TestToRun } from "@/lib/judge/types";
import { FakeBackend, okResult } from "./helpers/fake-backend";

const tests: TestToRun[] = [
  { index: 1, isPublic: true, input: "1 2\n", expected: "3\n" },
  { index: 2, isPublic: false, input: "HIDDEN-INPUT-7", expected: "HIDDEN-EXPECTED-9" },
  { index: 3, isPublic: false, input: "HIDDEN-INPUT-8", expected: "HIDDEN-EXPECTED-10" },
];
const base = { language: "python" as const, source: "print(1)", tests, timeLimitMs: 2000, memoryLimitMb: 256 };

// Each known "submission" is modelled by the raw result the judge would report for it.
const scenarios: [SubmissionVerdict, (stdout: string) => ReturnType<typeof okResult>][] = [
  ["ACCEPTED", (o) => okResult(o)],
  ["WRONG_ANSWER", () => okResult("nope")],
  ["COMPILATION_ERROR", () => okResult("", { compileError: true, exitCode: 1, stderr: "SyntaxError: bad token" })],
  ["RUNTIME_ERROR", () => okResult("", { exitCode: 1, stderr: "Traceback..." })],
  ["TIME_LIMIT_EXCEEDED", () => okResult("", { timedOut: true, exitCode: null, runtimeMs: 2000 })],
  ["MEMORY_LIMIT_EXCEEDED", () => okResult("", { memoryExceeded: true, exitCode: null })],
  ["INTERNAL_ERROR", () => okResult("", { internalError: true, exitCode: null })],
];

describe("classifyExecution produces every status", () => {
  for (const [verdict, make] of scenarios) {
    it(verdict, () => {
      expect(classifyExecution(make("3\n"), "3\n")).toBe(verdict);
    });
  }
  it("infrastructure failures win over user-program failures", () => {
    expect(classifyExecution(okResult("", { internalError: true, timedOut: true }), "")).toBe("INTERNAL_ERROR");
  });
  it("a timeout beats a non-zero exit code", () => {
    expect(classifyExecution(okResult("", { timedOut: true, exitCode: 137 }), "")).toBe("TIME_LIMIT_EXCEEDED");
  });
  it("compares output ignoring trailing whitespace", () => {
    expect(classifyExecution(okResult("3  \n\n"), "3")).toBe("ACCEPTED");
  });
});

describe("judgeTests overall verdict", () => {
  it("is ACCEPTED when every test passes", async () => {
    const backend = new FakeBackend((req) => okResult(tests.find((t) => t.input === req.stdin)!.expected));
    const r = await judgeTests({ ...base, backend });
    expect(r.status).toBe("ACCEPTED");
    expect(r.passedTests).toBe(3);
    expect(r.totalTests).toBe(3);
  });
  for (const [verdict, make] of scenarios.filter(([v]) => v !== "ACCEPTED")) {
    it(`reports ${verdict} and stops at the first failing test`, async () => {
      const backend = new FakeBackend((req, call) => (call === 0 ? okResult("3\n") : make(req.stdin)));
      const r = await judgeTests({ ...base, backend });
      expect(r.status).toBe(verdict);
      expect(r.passedTests).toBe(1);
      expect(r.tests.map((t) => t.status)).toEqual(["ACCEPTED", verdict, "NOT_RUN"]);
      expect(backend.calls).toHaveLength(2); // test 3 was never executed
    });
  }
  it("maps a backend that throws to INTERNAL_ERROR", async () => {
    const backend = new FakeBackend(() => {
      throw new Error("judge down");
    });
    const r = await judgeTests({ ...base, backend });
    expect(r.status).toBe("INTERNAL_ERROR");
  });
  it("takes the maximum runtime and memory over executed tests", async () => {
    const backend = new FakeBackend((req, call) => okResult(tests.find((t) => t.input === req.stdin)!.expected, { runtimeMs: 10 * (call + 1), memoryKb: 1000 * (call + 1) }));
    const r = await judgeTests({ ...base, backend });
    expect(r.runtimeMs).toBe(30);
    expect(r.memoryKb).toBe(3000);
  });
  it("includes the compile message only for compilation errors", async () => {
    const backend = new FakeBackend(() => okResult("", { compileError: true, exitCode: 1, stderr: "SyntaxError: bad token" }));
    const r = await judgeTests({ ...base, backend });
    expect(r.compileMessage).toContain("SyntaxError");
    const ok = await judgeTests({ ...base, backend: new FakeBackend((req) => okResult(tests.find((t) => t.input === req.stdin)!.expected)) });
    expect(ok.compileMessage).toBeNull();
  });
});

describe("hidden test protection", () => {
  // The program under test echoes its input to stdout and stderr, the worst case for leakage.
  const echo = new FakeBackend((req) => okResult(req.stdin, { exitCode: 1, stderr: `saw ${req.stdin}` }));

  it("never puts hidden input, expected output, stdout or stderr into the client result", async () => {
    const passPublic = new FakeBackend((req, call) => (call === 0 ? okResult("3\n") : okResult(req.stdin, { stderr: `saw ${req.stdin}` })));
    const r = await judgeTests({ ...base, backend: passPublic });
    const json = JSON.stringify(r);
    expect(json).not.toContain("HIDDEN-INPUT");
    expect(json).not.toContain("HIDDEN-EXPECTED");
    expect(r.tests[1].detail).toBeUndefined();
  });
  it("still exposes public test details", async () => {
    const r = await judgeTests({ ...base, backend: echo });
    expect(r.tests[0].detail?.input).toBe("1 2\n");
    expect(r.tests[0].detail?.expected).toBe("3\n");
  });
  it("persisted results contain verdicts only, not even public data", async () => {
    const r = await judgeTests({ ...base, backend: echo });
    const stored = JSON.stringify(toStoredResults(r.tests));
    expect(stored).not.toContain("detail");
    expect(stored).not.toContain("1 2");
    expect(stored).not.toContain("HIDDEN");
  });
  it("truncates very large public output", async () => {
    const big = new FakeBackend(() => okResult("x".repeat(50000)));
    const r = await judgeTests({ ...base, backend: big });
    expect(r.tests[0].detail!.actual.length).toBeLessThan(2100);
  });
});
