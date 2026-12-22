/**
 * Short-lived proof that the DATABASE-backed admission check passed for this user a moment ago.
 * Uses Web Crypto only, so it also runs in the edge middleware (which cannot reach Prisma). It is an
 * optimisation, not the authority: when it expires the request is sent through /gate, which re-checks.
 */
export const GATE_COOKIE = "cfrsi_gate";
export const GATE_TTL_SECONDS = 120;

const enc = new TextEncoder();
async function mac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}
function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signGate(userId: string, secret: string, nowMs: number = Date.now()): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + GATE_TTL_SECONDS;
  return `${exp}.${await mac(secret, `cfrsi-gate-v1.${userId}.${exp}`)}`;
}

export async function verifyGate(value: string | undefined | null, userId: string, secret: string | undefined, nowMs: number = Date.now()): Promise<boolean> {
  if (!value || !secret || !userId) return false;
  const [expRaw, given, extra] = value.split(".");
  if (extra !== undefined || !given || !/^\d{1,12}$/.test(expRaw ?? "")) return false;
  const exp = Number(expRaw);
  if (Math.floor(nowMs / 1000) > exp || exp - Math.floor(nowMs / 1000) > GATE_TTL_SECONDS + 5) return false;
  return sameString(await mac(secret, `cfrsi-gate-v1.${userId}.${exp}`), given);
}
