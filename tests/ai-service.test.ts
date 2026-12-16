import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ submission: { count: vi.fn() } }));
const problems = vi.hoisted(() => ({ getProblemDetail: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/problems", () => problems);

import { askAssistant, aiStatus } from "@/lib/ai/service";
import { resetRateLimits } from "@/lib/rate-limit";

const env = { ...process.env };
const fetchSpy = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  for (const k of ["AI_PROVIDER", "AI_API_KEY", "AI_MODEL", "AI_BASE_URL"]) delete process.env[k];
  vi.stubGlobal("fetch", fetchSpy);
  fetchSpy.mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: "Think about a dictionary.\n```python\ndef solve(a, t):\n    seen = {}\n    for i, x in enumerate(a):\n        if t - x in seen:\n            return seen[t - x], i\n        seen[x] = i\n```" } }] }), { status: 200 }));
});
afterEach(() => { process.env = { ...env }; vi.unstubAllGlobals(); });

describe("not configured", () => {
  it("reports the state and refuses every action without contacting anything", async () => {
    expect(aiStatus()).toEqual({ configured: false });
    await expect(askAssistant("u1", { feature: "explain", text: "closures" })).rejects.toMatchObject({ status: 503, code: "AI_NOT_CONFIGURED" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("with a local llama.cpp server", () => {
  beforeEach(() => { process.env.AI_PROVIDER = "llamacpp"; process.env.AI_BASE_URL = "http://127.0.0.1:8080/v1"; });
  const prob = { id: "p1", title: "Two Sum", description: "d", inputFormat: "i", outputFormat: "o", constraints: "c", editorial: "SECRET-EDITORIAL" };

  it("calls the local server without an API key and returns the text", async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "A closure remembers its scope." } }] }), { status: 200 }));
    const r = await askAssistant("u1", { feature: "explain", text: "closures" });
    expect(r.text).toContain("remembers");
    expect(fetchSpy.mock.calls[0][0]).toBe("http://127.0.0.1:8080/v1/chat/completions");
    expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });
  it("removes a full solution from a hint on an unsolved problem", async () => {
    problems.getProblemDetail.mockResolvedValue(prob);
    db.submission.count.mockResolvedValue(0);
    const r = await askAssistant("u1", { feature: "hint", text: "stuck", problemSlug: "two-sum", level: 3 });
    expect(r.redacted).toBe(true);
    expect(r.text).not.toContain("enumerate");
  });
  it("leaves the code alone once the learner has solved the problem", async () => {
    problems.getProblemDetail.mockResolvedValue(prob);
    db.submission.count.mockResolvedValue(1);
    const r = await askAssistant("u1", { feature: "review", text: "review", code: "x", problemSlug: "two-sum" });
    expect(r.redacted).toBe(false);
    expect(r.text).toContain("enumerate");
  });
  it("never sends the editorial or hidden data to the model", async () => {
    problems.getProblemDetail.mockResolvedValue(prob);
    db.submission.count.mockResolvedValue(0);
    await askAssistant("u1", { feature: "hint", text: "help", problemSlug: "two-sum" });
    expect(String(fetchSpy.mock.calls[0][1].body)).not.toContain("SECRET-EDITORIAL");
  });
  it("enforces the smaller local input limits", async () => {
    await expect(askAssistant("u1", { feature: "review", text: "x", code: "y".repeat(5000) })).rejects.toMatchObject({ status: 400 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("rate limits per user", async () => {
    for (let i = 0; i < 3; i++) await askAssistant("u1", { feature: "explain", text: `q${i}` });
    await expect(askAssistant("u1", { feature: "explain", text: "again" })).rejects.toMatchObject({ status: 429 });
    await expect(askAssistant("u2", { feature: "explain", text: "other user" })).resolves.toBeTruthy();
  });
  it("turns a down model server into a clear error", async () => {
    fetchSpy.mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(askAssistant("u1", { feature: "explain", text: "x" })).rejects.toMatchObject({ status: 502, code: "AI_PROVIDER_ERROR" });
  });
});
