export class AiError extends Error {
  constructor(public readonly code: "NOT_CONFIGURED" | "PROVIDER_ERROR" | "RATE_LIMITED" | "BAD_RESPONSE", message: string) {
    super(message);
  }
}

export interface AiRequest { system: string; user: string; maxTokens: number }
export interface AiProvider { readonly name: string; complete(req: AiRequest): Promise<string> }

export interface AiConfig {
  provider: "anthropic" | "openai" | "llamacpp";
  /** Empty for a local llama.cpp server, which needs no key. */
  apiKey: string;
  model: string;
  baseUrl?: string;
  timeoutMs: number;
}

/**
 * Returns null when nothing usable is configured. Nothing is simulated in that case: the AI page shows a
 * "not configured" state and every action is disabled.
 *
 *  - anthropic / openai: need AI_API_KEY and AI_MODEL.
 *  - llamacpp (a local `llama-server`, OpenAI-compatible): needs only AI_PROVIDER=llamacpp. The server address
 *    defaults to http://127.0.0.1:8080/v1, no key is required, and AI_MODEL is optional because llama-server
 *    answers with whichever model it loaded.
 */
export function getAiConfig(env: Record<string, string | undefined> = process.env): AiConfig | null {
  const provider = (env.AI_PROVIDER || "").trim().toLowerCase();
  const apiKey = env.AI_API_KEY?.trim() || "";
  const model = env.AI_MODEL?.trim() || "";
  const baseUrl = env.AI_BASE_URL?.trim() || undefined;
  const t = Number.parseInt(env.AI_TIMEOUT_MS || "", 10);
  if (provider === "llamacpp") {
    return { provider, apiKey, model: model || "local", baseUrl: baseUrl || "http://127.0.0.1:8080/v1", timeoutMs: Number.isFinite(t) && t > 0 ? t : 180_000 };
  }
  if (!apiKey || !model || (provider !== "anthropic" && provider !== "openai")) return null;
  return { provider, apiKey, model, baseUrl, timeoutMs: Number.isFinite(t) && t > 0 ? t : 45_000 };
}

async function post(url: string, headers: Record<string, string>, body: unknown, timeoutMs: number): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new AiError("PROVIDER_ERROR", "The AI provider could not be reached.");
  }
  if (res.status === 429) throw new AiError("RATE_LIMITED", "The AI provider is busy. Try again shortly.");
  if (!res.ok) throw new AiError("PROVIDER_ERROR", `The AI provider returned an error (${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new AiError("BAD_RESPONSE", "The AI provider sent an unreadable response.");
  }
}

class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  constructor(private cfg: AiConfig) {}
  async complete(req: AiRequest) {
    const base = (this.cfg.baseUrl || "https://api.anthropic.com").replace(/\/+$/, "");
    const data = (await post(`${base}/v1/messages`, { "x-api-key": this.cfg.apiKey, "anthropic-version": "2023-06-01" }, {
      model: this.cfg.model, max_tokens: req.maxTokens, system: req.system, messages: [{ role: "user", content: req.user }],
    }, this.cfg.timeoutMs)) as { content?: { type?: string; text?: string }[] };
    const text = data.content?.filter((b) => b.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n");
    if (!text) throw new AiError("BAD_RESPONSE", "The AI provider returned no text.");
    return text;
  }
}

/** Any OpenAI-compatible chat completions endpoint. */
class OpenAiProvider implements AiProvider {
  readonly name: string;
  constructor(private cfg: AiConfig) {
    this.name = cfg.provider;
  }
  async complete(req: AiRequest) {
    const base = (this.cfg.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    const headers: Record<string, string> = this.cfg.apiKey ? { Authorization: `Bearer ${this.cfg.apiKey}` } : {};
    const data = (await post(`${base}/chat/completions`, headers, {
      model: this.cfg.model, max_tokens: req.maxTokens, messages: [{ role: "system", content: req.system }, { role: "user", content: req.user }],
    }, this.cfg.timeoutMs)) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new AiError("BAD_RESPONSE", "The AI provider returned no text.");
    return text;
  }
}

export function createProvider(cfg: AiConfig): AiProvider {
  return cfg.provider === "anthropic" ? new AnthropicProvider(cfg) : new OpenAiProvider(cfg); // openai and llamacpp share one protocol
}
