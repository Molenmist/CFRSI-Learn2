import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { rateLimit } from "@/lib/rate-limit";
import { AiError, createProvider, getAiConfig } from "@/lib/ai/provider";
import { buildPrompt, getAiLimits, guardOutput, validateAiInput, type AiFeature } from "@/lib/ai/features";
import { getProblemDetail } from "@/lib/problems";

export function aiStatus() {
  const cfg = getAiConfig();
  return cfg ? { configured: true as const, provider: cfg.provider, limits: getAiLimits(cfg.provider) } : { configured: false as const };
}

/**
 * Nothing about the request is stored or logged: no prompt, no code, no answer. Hidden tests and editorials are never
 * read here, because the only problem data loaded is the public statement.
 */
export async function askAssistant(userId: string, input: { feature: AiFeature; text: string; code?: string; language?: string; level?: 1 | 2 | 3; problemSlug?: string }) {
  const cfg = getAiConfig();
  if (!cfg) throw new ServiceError(503, "AI_NOT_CONFIGURED", "The AI assistant is not configured on this server.");
  const limits = getAiLimits(cfg.provider);
  const bad = validateAiInput(input, limits);
  if (bad) throw new ServiceError(400, "VALIDATION_ERROR", bad);

  const minute = rateLimit(`ai-min:${userId}`, limits.perMinute, 60_000);
  const hour = rateLimit(`ai-hour:${userId}`, limits.perHour, 3_600_000);
  if (!minute.allowed || !hour.allowed) throw new ServiceError(429, "RATE_LIMITED", `You are asking too quickly. Try again in ${Math.max(minute.retryAfterSec, hour.retryAfterSec)} seconds.`);

  let problem;
  let solved = false;
  if (input.problemSlug) {
    const p = await getProblemDetail(input.problemSlug); // unlocked problems only, no tests, no editorial in the fields used
    if (!p) throw new ServiceError(404, "NOT_FOUND", "Problem not found.");
    problem = { title: p.title, description: p.description, inputFormat: p.inputFormat, outputFormat: p.outputFormat, constraints: p.constraints };
    solved = (await prisma.submission.count({ where: { userId, problemId: p.id, status: "ACCEPTED" } })) > 0;
  }

  const { system, user } = buildPrompt({ ...input, problem, problemSolvedByUser: solved });
  try {
    const raw = await createProvider(cfg).complete({ system, user, maxTokens: limits.maxTokens });
    const guarded = guardOutput(raw, { problemUnsolved: !!problem && !solved });
    return { text: guarded.text, redacted: guarded.redacted, provider: cfg.provider };
  } catch (e) {
    if (e instanceof AiError) throw new ServiceError(e.code === "RATE_LIMITED" ? 429 : 502, `AI_${e.code}`, e.message);
    throw e;
  }
}
