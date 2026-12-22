import type { ZodType, ZodTypeDef } from "zod";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { ServiceError } from "@/lib/service-error";
import { clientIp } from "@/lib/client-ip";

export { clientIp } from "@/lib/client-ip";

export async function requireUser(message = "Log in to continue."): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ServiceError(401, "UNAUTHENTICATED", message);
  return user;
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T, ZodTypeDef, unknown>): Promise<T> {
  const body = await readJson(request);
  if (!body.ok) throw new ServiceError(400, "BAD_JSON", "Request body must be JSON.");
  const parsed = schema.safeParse(body.data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ServiceError(400, "VALIDATION_ERROR", first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid request.");
  }
  return parsed.data;
}

export function parseQuery<T>(url: string, schema: ZodType<T, ZodTypeDef, unknown>): T {
  const raw = Object.fromEntries(new URL(url).searchParams.entries());
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ServiceError(400, "VALIDATION_ERROR", first ? `${first.path.join(".")}: ${first.message}` : "Invalid query.");
  }
  return parsed.data;
}

export function enforceRateLimit(key: string, limit: number, windowMs: number, what: string): void {
  const r = rateLimit(key, limit, windowMs);
  if (!r.allowed) throw new ServiceError(429, "RATE_LIMITED", `Too many ${what}. Try again in ${r.retryAfterSec} seconds.`);
}

/** Execution endpoints are limited per user and per address. */
export function enforceExecutionLimits(request: Request, userId: string, kind: "run" | "submit" | "playground") {
  const perUser = kind === "submit" ? 10 : 20;
  enforceRateLimit(`${kind}:${userId}`, perUser, 60_000, kind === "submit" ? "submissions" : "runs");
  enforceRateLimit(`${kind}-ip:${clientIp(request)}`, perUser * 6, 60_000, "requests from this network");
}
