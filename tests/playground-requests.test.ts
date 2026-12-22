import { afterEach, describe, expect, it } from "vitest";
import { buildRunRequest } from "@/lib/playground/requests";
import { playgroundStatus } from "@/lib/playground/status";
import { clientIp } from "@/lib/client-ip";
import type { ExecutionResult } from "@/lib/judge/types";

const exec = (over: Partial<ExecutionResult> = {}): ExecutionResult => ({ exitCode: 0, stdout: "", stderr: "", timedOut: false, memoryExceeded: false, compileError: false, internalError: false, runtimeMs: 1, memoryKb: 1, ...over });

describe("buildRunRequest", () => {
  it("sends SQL as setup script on stdin and the query as source", () => {
    const r = buildRunRequest("sql", [{ name: "setup.sql", content: "CREATE TABLE t(a);" }, { name: "query.sql", content: "SELECT 1;" }], "ignored");
    expect(r?.source).toBe("SELECT 1;");
    expect(r?.stdin).toBe("CREATE TABLE t(a);");
    expect(r?.files).toBeUndefined();
  });
  it("sends multi-file JavaScript with the entry file and user stdin", () => {
    const files = [{ name: "util.js", content: "u" }, { name: "main.js", content: "m" }];
    const r = buildRunRequest("javascript", files, "in", undefined);
    expect(r?.entry).toBe("main.js");
    expect(r?.source).toBe("m");
    expect(r?.stdin).toBe("in");
    expect(r?.files).toHaveLength(2);
  });
  it("honours a preferred entry and fixed resource limits", () => {
    const r = buildRunRequest("python", [{ name: "a.py", content: "x" }, { name: "main.py", content: "y" }], "", "a.py");
    expect(r?.entry).toBe("a.py");
    expect(r?.timeLimitMs).toBe(5000);
    expect(r?.memoryLimitMb).toBe(128);
  });
  it("returns null when there is nothing to run", () => {
    expect(buildRunRequest("python", [{ name: "notes.txt", content: "" }], "")).toBeNull();
    expect(buildRunRequest("sql", [], "")).toBeNull();
  });
});

describe("playgroundStatus", () => {
  it("classifies results with the same precedence as the judge", () => {
    expect(playgroundStatus(exec())).toBe("OK");
    expect(playgroundStatus(exec({ exitCode: 1 }))).toBe("RUNTIME_ERROR");
    expect(playgroundStatus(exec({ compileError: true, exitCode: 1 }))).toBe("COMPILE_ERROR");
    expect(playgroundStatus(exec({ timedOut: true, exitCode: null }))).toBe("TIME_LIMIT");
    expect(playgroundStatus(exec({ memoryExceeded: true, exitCode: null }))).toBe("MEMORY_LIMIT");
    expect(playgroundStatus(exec({ internalError: true, timedOut: true }))).toBe("INTERNAL_ERROR");
  });
});

describe("clientIp", () => {
  afterEach(() => { delete process.env.TRUST_PROXY; });
  const req = (h: Record<string, string>) => new Request("http://x", { headers: h });
  it("ignores forwarding headers unless the proxy is trusted", () => {
    expect(clientIp(req({ "x-forwarded-for": "9.9.9.9" }))).toBe("direct");
  });
  it("uses the first forwarded address when TRUST_PROXY=true", () => {
    process.env.TRUST_PROXY = "true";
    expect(clientIp(req({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" }))).toBe("9.9.9.9");
    expect(clientIp(req({ "x-real-ip": "8.8.8.8" }))).toBe("8.8.8.8");
    expect(clientIp(req({}))).toBe("direct");
  });
  it("refuses absurdly long values", () => {
    process.env.TRUST_PROXY = "true";
    expect(clientIp(req({ "x-forwarded-for": "a".repeat(200) }))).toBe("direct");
  });
});
