import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Internal hand-off between the /sso route (which verified the portal token and provisioned the account) and the Auth.js
 * "portal" credentials provider (which creates the session). Signed with AUTH_SECRET and valid for 30 seconds, so the
 * provider can never be used to sign in as an arbitrary user id.
 */
const TTL_SECONDS = 30;
const mac = (secret: string, userId: string, exp: number) => createHmac("sha256", secret).update(`cfrsi-session-v1.${userId}.${exp}`).digest("hex");

export function signAssertion(userId: string, secret: string, nowMs: number = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + TTL_SECONDS;
  return `${userId}.${exp}.${mac(secret, userId, exp)}`;
}

/** Returns the user id if the assertion is genuine and fresh, otherwise null. */
export function verifyAssertion(value: unknown, secret: string | undefined, nowMs: number = Date.now()): string | null {
  if (typeof value !== "string" || !secret || value.length > 200) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [userId, expRaw, given] = parts;
  if (!userId || !/^\d{1,12}$/.test(expRaw) || !/^[0-9a-f]{64}$/.test(given)) return null;
  const exp = Number(expRaw);
  if (Math.floor(nowMs / 1000) > exp) return null;
  const a = Buffer.from(given, "hex"), b = Buffer.from(mac(secret, userId, exp), "hex");
  return a.length === b.length && timingSafeEqual(a, b) ? userId : null;
}
