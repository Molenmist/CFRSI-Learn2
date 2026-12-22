import { createHmac, timingSafeEqual } from "node:crypto";

export type PortalErrorCode = "NOT_CONFIGURED" | "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" | "NOT_YET_VALID" | "WRONG_ISSUER" | "TOO_LONG_LIVED";

export class PortalAuthError extends Error {
  constructor(public readonly code: PortalErrorCode, message: string) {
    super(message);
    this.name = "PortalAuthError";
  }
}

export interface SsoClaims {
  sub: string; email: string; name: string; reg: string; batch: string; status: string; iat: number; exp: number; jti: string;
}

const B64URL = /^[A-Za-z0-9_-]+$/;
const MAX_TOKEN_CHARS = 4096;
const MAX_LIFETIME_SECONDS = 120;   // the portal issues 60 s tokens; anything much longer is not ours
const CLOCK_SKEW_SECONDS = 30;

const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
const str = (v: unknown, max = 200): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

/**
 * Verifies a hand-off token from the CFRSI portal: signature (constant time), issuer, audience, lifetime and shape.
 * It does NOT check whether the student is admitted or whether the token was used before: the service does both.
 */
export function verifySsoToken(token: string, opts: { secret: string | null; now?: number }): SsoClaims {
  const secret = opts.secret;
  if (!secret) throw new PortalAuthError("NOT_CONFIGURED", "Portal sign-in is not configured.");
  if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_CHARS) throw new PortalAuthError("MALFORMED", "Malformed token.");
  const parts = token.split(".");
  if (parts.length !== 2 || !parts.every((p) => p.length > 0 && B64URL.test(p))) throw new PortalAuthError("MALFORMED", "Malformed token.");
  const [body, mac] = parts;

  const expected = createHmac("sha256", secret).update(`cfrsi-sso-v1.${body}`).digest();
  const given = fromB64url(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new PortalAuthError("BAD_SIGNATURE", "Invalid token signature.");

  let p: Record<string, unknown>;
  try {
    p = JSON.parse(fromB64url(body).toString("utf8"));
  } catch {
    throw new PortalAuthError("MALFORMED", "Malformed token.");
  }
  if (typeof p !== "object" || p === null || Array.isArray(p)) throw new PortalAuthError("MALFORMED", "Malformed token.");
  if (p.v !== 1 || p.iss !== "cfrsi-portal" || p.aud !== "cfrsi-learn") throw new PortalAuthError("WRONG_ISSUER", "Token was not issued for CFRSI Learn.");
  if (!str(p.sub, 40) || !str(p.email, 254) || !str(p.name, 200) || !str(p.reg, 60) || !str(p.batch, 20) || !str(p.status, 40) || !str(p.jti, 64) || (p.jti as string).length < 8
      || typeof p.iat !== "number" || typeof p.exp !== "number" || !Number.isFinite(p.iat) || !Number.isFinite(p.exp)) {
    throw new PortalAuthError("MALFORMED", "Malformed token.");
  }
  const email = (p.email as string).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new PortalAuthError("MALFORMED", "Malformed token.");

  const now = Math.floor(opts.now ?? Date.now() / 1000);
  if (p.exp - p.iat > MAX_LIFETIME_SECONDS) throw new PortalAuthError("TOO_LONG_LIVED", "Token lifetime is too long.");
  if (p.iat > now + CLOCK_SKEW_SECONDS) throw new PortalAuthError("NOT_YET_VALID", "Token is not valid yet.");
  if (now > p.exp + CLOCK_SKEW_SECONDS) throw new PortalAuthError("EXPIRED", "Token has expired. Open CFRSI Learn again from your dashboard.");

  return { sub: p.sub as string, email, name: p.name as string, reg: p.reg as string, batch: (p.batch as string).toUpperCase(), status: p.status as string, iat: p.iat, exp: p.exp, jti: p.jti as string };
}

/** Signature the portal expects on its /api/learn/access endpoint. */
export function accessSignature(secret: string, timestamp: number, email: string): string {
  return createHmac("sha256", secret).update(`cfrsi-access-v1.${Math.trunc(timestamp)}.${email.trim().toLowerCase()}`).digest("hex");
}
