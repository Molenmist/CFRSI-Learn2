import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import { AiError, createProvider, getAiConfig } from "@/lib/ai/provider";
import { AI_LIMITS, buildPrompt, getAiLimits, guardOutput, validateAiInput, type PublicProblemContext } from "@/lib/ai/features";

describe("llama.cpp configuration", () => {
  it("is configured by AI_PROVIDER alone, with sensible local defaults", () => {
    expect(getAiConfig({ AI_PROVIDER: "llamacpp" })).toEqual({ provider: "llamacpp", apiKey: "", model: "local", baseUrl: "http://127.0.0.1:8080/v1", timeoutMs: 180_000 });
  });
  it("honours an explicit address, model and timeout", () => {
    const c = getAiConfig({ AI_PROVIDER: "llamacpp", AI_BASE_URL: "http://127.0.0.1:9000/v1", AI_MODEL: "qwen2.5-coder-3b", AI_TIMEOUT_MS: "60000" })!;
    expect([c.baseUrl, c.model, c.timeoutMs]).toEqual(["http://127.0.0.1:9000/v1", "qwen2.5-coder-3b", 60000]);
  });
  it("uses tighter input limits for a small local model, and lets the environment override them", () => {
    const local = getAiLimits("llamacpp", {});
    expect(local.codeChars).toBeLessThan(AI_LIMITS.codeChars);
    expect(local.maxTokens).toBeLessThan(AI_LIMITS.maxTokens);
    expect(getAiLimits("llamacpp", { AI_MAX_CODE_CHARS: "8000" }).codeChars).toBe(8000);
    expect(getAiLimits("openai", {})).toEqual(AI_LIMITS);
  });
  it("validates against the limits it is given", () => {
    const l = getAiLimits("llamacpp", {});
    expect(validateAiInput({ feature: "review", text: "x", code: "y".repeat(l.codeChars + 1) }, l)).toMatch(/under/);
    expect(validateAiInput({ feature: "review", text: "x", code: "y".repeat(l.codeChars + 1) })).toBeNull();
  });
});

describe("getAiConfig (not configured state)", () => {
  it("returns null unless provider, key and model are all present", () => {
    expect(getAiConfig({})).toBeNull();
    expect(getAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "k" })).toBeNull();
    expect(getAiConfig({ AI_PROVIDER: "anthropic", AI_MODEL: "m" })).toBeNull();
    expect(getAiConfig({ AI_API_KEY: "k", AI_MODEL: "m" })).toBeNull();
    expect(getAiConfig({ AI_PROVIDER: "other", AI_API_KEY: "k", AI_MODEL: "m" })).toBeNull();
    expect(getAiConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "  ", AI_MODEL: "m" })).toBeNull();
  });
  it("returns a config when complete", () => {
    expect(getAiConfig({ AI_PROVIDER: "OpenAI", AI_API_KEY: "k", AI_MODEL: "m" })).toEqual({ provider: "openai", apiKey: "k", model: "m", baseUrl: undefined, timeoutMs: 45_000 });
  });
});

describe("providers against a local mock server", () => {
  let server: http.Server;
  let base = "";
  const seen: { url?: string; headers: http.IncomingHttpHeaders; body: any }[] = [];
  let mode: "ok" | "429" | "500" | "garbage" | "empty" = "ok";
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        seen.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
        if (mode === "429") { res.statusCode = 429; return res.end("{}"); }
        if (mode === "500") { res.statusCode = 500; return res.end("{}"); }
        if (mode === "garbage") return res.end("not json");
        if (mode === "empty") return res.end("{}");
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(req.url!.includes("/v1/messages") ? { content: [{ type: "text", text: "anthropic says hi" }] } : { choices: [{ message: { content: "openai says hi" } }] }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterAll(() => server.close());

  it("Anthropic: sends key, version, model, system and user, and reads the text", async () => {
    mode = "ok";
    const p = createProvider({ provider: "anthropic", apiKey: "sk-test", model: "model-x", baseUrl: base, timeoutMs: 5000 });
    expect(await p.complete({ system: "SYS", user: "USER", maxTokens: 123 })).toBe("anthropic says hi");
    const r = seen.at(-1)!;
    expect(r.url).toBe("/v1/messages");
    expect(r.headers["x-api-key"]).toBe("sk-test");
    expect(r.headers["anthropic-version"]).toBeTruthy();
    expect(r.body).toEqual({ model: "model-x", max_tokens: 123, system: "SYS", messages: [{ role: "user", content: "USER" }] });
  });
  it("OpenAI-compatible: sends a bearer token and chat messages", async () => {
    mode = "ok";
    const p = createProvider({ provider: "openai", apiKey: "sk-test", model: "model-y", baseUrl: base, timeoutMs: 5000 });
    expect(await p.complete({ system: "SYS", user: "USER", maxTokens: 50 })).toBe("openai says hi");
    const r = seen.at(-1)!;
    expect(r.url).toBe("/chat/completions");
    expect(r.headers.authorization).toBe("Bearer sk-test");
    expect(r.body.messages).toEqual([{ role: "system", content: "SYS" }, { role: "user", content: "USER" }]);
  });
  it("maps failures to AiError without leaking the key", async () => {
    const p = createProvider({ provider: "openai", apiKey: "sk-SECRET", model: "m", baseUrl: base, timeoutMs: 5000 });
    for (const [m, code] of [["429", "RATE_LIMITED"], ["500", "PROVIDER_ERROR"], ["garbage", "BAD_RESPONSE"], ["empty", "BAD_RESPONSE"]] as const) {
      mode = m;
      const err = await p.complete({ system: "s", user: "u", maxTokens: 1 }).catch((e) => e);
      expect(err).toBeInstanceOf(AiError);
      expect(err.code).toBe(code);
      expect(err.message).not.toContain("sk-SECRET");
    }
  });
  it("llama.cpp: no key needed, no Authorization header, model defaults to local, reads OpenAI-style replies", async () => {
    mode = "ok";
    const cfg = getAiConfig({ AI_PROVIDER: "llamacpp", AI_BASE_URL: base })!;
    expect(cfg.apiKey).toBe("");
    expect(cfg.model).toBe("local");
    const p = createProvider(cfg);
    expect(p.name).toBe("llamacpp");
    expect(await p.complete({ system: "S", user: "U", maxTokens: 10 })).toBe("openai says hi");
    const r = seen.at(-1)!;
    expect(r.url).toBe("/chat/completions");
    expect(r.headers.authorization).toBeUndefined();
    expect(r.body.model).toBe("local");
  });
  it("reports an unreachable provider", async () => {
    const p = createProvider({ provider: "openai", apiKey: "k", model: "m", baseUrl: "http://127.0.0.1:1", timeoutMs: 5000 });
    await expect(p.complete({ system: "s", user: "u", maxTokens: 1 })).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
  });
});

const problem: PublicProblemContext = { title: "Two Sum", description: "Find two numbers.", inputFormat: "n and target", outputFormat: "two indices", constraints: "n <= 20000" };

describe("prompt building", () => {
  it("tells the model not to solve unsolved problems", () => {
    const p = buildPrompt({ feature: "hint", text: "stuck", problem, problemSolvedByUser: false, level: 2 });
    expect(p.system).toMatch(/NOT solved/);
    expect(p.user).toContain("Hint level requested: 2");
    expect(p.user).toContain("Two Sum");
  });
  it("does not add the restriction once the learner has solved it", () => {
    expect(buildPrompt({ feature: "review", text: "", code: "x", problem, problemSolvedByUser: true }).system).not.toMatch(/NOT solved/);
  });
  it("only ever includes the public statement fields", () => {
    const withExtras = { ...problem, editorial: "SECRET-EDITORIAL", tests: ["SECRET-HIDDEN-TEST"] } as unknown as PublicProblemContext;
    const p = buildPrompt({ feature: "hint", text: "help", problem: { title: withExtras.title, description: withExtras.description, inputFormat: withExtras.inputFormat, outputFormat: withExtras.outputFormat, constraints: withExtras.constraints } });
    expect(JSON.stringify(p)).not.toContain("SECRET");
  });
  it("includes the learner's code and language", () => {
    const p = buildPrompt({ feature: "error", text: "TypeError", code: "print(x)", language: "python" });
    expect(p.user).toContain("print(x)");
    expect(p.user).toContain("(python)");
  });
});

describe("guardOutput (hints must not reveal full solutions)", () => {
  const solution = "Here you go:\n```python\ndef solve(a, t):\n    seen = {}\n    for i, x in enumerate(a):\n        if t - x in seen:\n            return seen[t - x], i\n        seen[x] = i\n```\nEnjoy.";
  it("removes long code blocks for unsolved problems", () => {
    const r = guardOutput(solution, { problemUnsolved: true });
    expect(r.redacted).toBe(true);
    expect(r.text).not.toContain("enumerate");
    expect(r.text).toContain("code block was removed");
  });
  it("removes unfenced runs of code-like lines", () => {
    const raw = "Try this:\n    seen = {}\n    for x in a:\n        if t - x in seen:\n            return 1\n        seen[x] = 1\nDone.";
    const r = guardOutput(raw, { problemUnsolved: true });
    expect(r.redacted).toBe(true);
    expect(r.text).not.toContain("seen[x]");
  });
  it("keeps tiny inline snippets and ordinary prose", () => {
    const raw = "Use a dictionary:\n```python\nseen = {}\n```\nThink about what to store.";
    const r = guardOutput(raw, { problemUnsolved: true });
    expect(r.redacted).toBe(false);
    expect(r.text).toBe(raw);
  });
  it("leaves everything alone when the problem is solved or there is no problem", () => {
    expect(guardOutput(solution, { problemUnsolved: false })).toEqual({ text: solution, redacted: false });
  });
});

describe("validateAiInput", () => {
  it("accepts a normal request", () => expect(validateAiInput({ feature: "explain", text: "closures" })).toBeNull());
  it("rejects unknown features, empty input and oversize input", () => {
    expect(validateAiInput({ feature: "hack", text: "x" })).toMatch(/Unknown/);
    expect(validateAiInput({ feature: "explain", text: "  " })).toMatch(/Write/);
    expect(validateAiInput({ feature: "explain", text: "x".repeat(AI_LIMITS.textChars + 1) })).toMatch(/under/);
    expect(validateAiInput({ feature: "review", text: "x", code: "y".repeat(AI_LIMITS.codeChars + 1) })).toMatch(/under/);
  });
  it("lets a study plan be requested with an empty message", () => expect(validateAiInput({ feature: "plan", text: "" })).toBeNull());
});
