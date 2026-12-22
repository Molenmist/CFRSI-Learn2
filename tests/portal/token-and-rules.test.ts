import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PortalAuthError, accessSignature, verifySsoToken } from "@/lib/portal/token";
import { GATE_COOKIE, GATE_TTL_SECONDS, signGate, verifyGate } from "@/lib/portal/gate-cookie";
import { signAssertion, verifyAssertion } from "@/lib/portal/assertion";
import { decideAccess, needsRecheck } from "@/lib/portal/rules";
import { isPublicPath, safeNext } from "@/lib/portal/paths";
import { admissionRequired, graceSeconds, localRegistrationAllowed, portalLoginUrl, portalUrl, recheckSeconds, ssoSecret } from "@/lib/portal/config";

const SECRET = "0123456789abcdef0123456789abcdef-test-secret";
// Produced by the REAL portal code (cfrsi_portal/app.py make_sso_token / access_signature) with fixed inputs.
const PORTAL_TOKEN = "eyJhdWQiOiJjZnJzaS1sZWFybiIsImJhdGNoIjoiQUkiLCJlbWFpbCI6ImFzaGFAZXhhbXBsZS5jb20iLCJleHAiOjE4MDAwMDAwNjAsImlhdCI6MTgwMDAwMDAwMCwiaXNzIjoiY2Zyc2ktcG9ydGFsIiwianRpIjoiZml4ZWQtanRpLTEiLCJuYW1lIjoiQXNoYSBSYW8iLCJyZWciOiJDRlJTSS0yNjEyLUFCQzEyMyIsInN0YXR1cyI6IkFkbWl0dGVkIiwic3ViIjoiNyIsInYiOjF9.a1quM7ORyx4gTjooSsmuL8R4jGWp3ciTexkjUsjbyxM";
const PORTAL_ACCESS_SIG = "b7dd2768a0c9eb9a966edf36b561c15b891f14323ee9865daf8dace0b2fe342a";
const T0 = 1_800_000_000;

const b64 = (o: unknown) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
/** Signs a payload exactly like the portal does, so tests can build edge-case tokens. */
export function sign(payload: Record<string, unknown>, secret = SECRET) {
  const body = b64(payload);
  return `${body}.${createHmac("sha256", secret).update(`cfrsi-sso-v1.${body}`).digest("base64url")}`;
}
export const claims = (over: Record<string, unknown> = {}) => ({ v: 1, iss: "cfrsi-portal", aud: "cfrsi-learn", sub: "7", email: "asha@example.com", name: "Asha Rao", reg: "CFRSI-2612-ABC123", batch: "AI", status: "Admitted", iat: T0, exp: T0 + 60, jti: "fixed-jti-1", ...over });
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return e instanceof PortalAuthError ? e.code : `OTHER:${String(e)}`; } return "NO_ERROR"; };

describe("token compatibility with the real portal", () => {
  it("accepts a token minted by the Flask portal", () => {
    expect(verifySsoToken(PORTAL_TOKEN, { secret: SECRET, now: T0 + 10 })).toEqual({ sub: "7", email: "asha@example.com", name: "Asha Rao", reg: "CFRSI-2612-ABC123", batch: "AI", status: "Admitted", iat: T0, exp: T0 + 60, jti: "fixed-jti-1" });
  });
  it("computes the same access signature as the portal", () => {
    expect(accessSignature(SECRET, T0, " Asha@Example.com ")).toBe(PORTAL_ACCESS_SIG);
  });
  it("my test signer matches the portal's bytes exactly", () => {
    expect(sign(JSON.parse(Buffer.from(PORTAL_TOKEN.split(".")[0], "base64url").toString()))).toBe(PORTAL_TOKEN);
  });
});

describe("verifySsoToken rejects everything that is not a fresh, genuine portal token", () => {
  const ok = () => sign(claims());
  it("wrong secret / tampered payload / tampered signature", () => {
    expect(code(() => verifySsoToken(ok(), { secret: "x".repeat(40), now: T0 }))).toBe("BAD_SIGNATURE");
    const [body, mac] = ok().split(".");
    const evil = b64({ ...claims(), email: "admin@example.com" });
    expect(code(() => verifySsoToken(`${evil}.${mac}`, { secret: SECRET, now: T0 }))).toBe("BAD_SIGNATURE");
    expect(code(() => verifySsoToken(`${body}.${mac.slice(0, -2)}AA`, { secret: SECRET, now: T0 }))).toBe("BAD_SIGNATURE");
    expect(code(() => verifySsoToken(`${body}.${mac.slice(0, 10)}`, { secret: SECRET, now: T0 }))).toBe("BAD_SIGNATURE");
  });
  it("is disabled when the secret is missing", () => {
    expect(code(() => verifySsoToken(ok(), { secret: null }))).toBe("NOT_CONFIGURED");
  });
  it("malformed input", () => {
    const cases: [string, string][] = [
      ["empty string", ""], ["no dot", "abc"], ["three parts", "a.b.c"], ["only a dot", "."], ["no signature", "a."], ["no payload", ".b"],
      ["illegal characters", "not base64!.sig"], ["longer than the limit", "x".repeat(5000)],
      ["signed empty object", sign({})], ["signed JSON array", sign([1] as unknown as Record<string, unknown>)],
      ["signed non-JSON text", `${b64("not json")}.${createHmac("sha256", SECRET).update(`cfrsi-sso-v1.${b64("not json")}`).digest("base64url")}`],
    ];
    for (const [label, token] of cases) {
      // anything that is not a signed, well-formed portal payload must be refused as malformed or as a bad signature, never accepted
      expect(["MALFORMED", "BAD_SIGNATURE", "WRONG_ISSUER"], label).toContain(code(() => verifySsoToken(token, { secret: SECRET, now: T0 })));
    }
    expect(code(() => verifySsoToken(sign({}), { secret: SECRET, now: T0 }))).toBe("WRONG_ISSUER");
    expect(code(() => verifySsoToken(sign([1] as unknown as Record<string, unknown>), { secret: SECRET, now: T0 }))).toBe("MALFORMED");
    expect(code(() => verifySsoToken(undefined as unknown as string, { secret: SECRET }))).toBe("MALFORMED");
    expect(code(() => verifySsoToken(sign(claims({ email: "not-an-email" })), { secret: SECRET, now: T0 }))).toBe("MALFORMED");
    expect(code(() => verifySsoToken(sign(claims({ jti: "short" })), { secret: SECRET, now: T0 }))).toBe("MALFORMED");
    expect(code(() => verifySsoToken(sign(claims({ exp: "soon" })), { secret: SECRET, now: T0 }))).toBe("MALFORMED");
    expect(code(() => verifySsoToken(sign(claims({ batch: 5 })), { secret: SECRET, now: T0 }))).toBe("MALFORMED");
  });
  it("issuer, audience and version", () => {
    for (const over of [{ iss: "someone-else" }, { aud: "other-app" }, { v: 2 }]) expect(code(() => verifySsoToken(sign(claims(over)), { secret: SECRET, now: T0 }))).toBe("WRONG_ISSUER");
  });
  it("lifetime: expired, not yet valid, and suspiciously long-lived", () => {
    expect(code(() => verifySsoToken(ok(), { secret: SECRET, now: T0 + 60 + 31 }))).toBe("EXPIRED");
    expect(code(() => verifySsoToken(ok(), { secret: SECRET, now: T0 + 60 + 29 }))).toBe("NO_ERROR"); // small clock skew is tolerated
    expect(code(() => verifySsoToken(ok(), { secret: SECRET, now: T0 - 31 }))).toBe("NOT_YET_VALID");
    expect(code(() => verifySsoToken(sign(claims({ exp: T0 + 3600 })), { secret: SECRET, now: T0 }))).toBe("TOO_LONG_LIVED");
  });
  it("normalises the email and the program code", () => {
    const c = verifySsoToken(sign(claims({ email: "  Mixed@Example.COM ", batch: "ml" })), { secret: SECRET, now: T0 });
    expect([c.email, c.batch]).toEqual(["mixed@example.com", "ML"]);
  });
});

describe("access rules", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const link = (over = {}) => ({ admitted: true, status: "Admitted", checkedAt: new Date(now.getTime() - 60_000), ...over });
  const d = (over: Partial<Parameters<typeof decideAccess>[0]> = {}) => decideAccess({ role: "STUDENT", suspended: false, link: link(), now, graceSeconds: 3600, ...over });
  it("admitted students pass", () => expect(d()).toEqual({ allowed: true, kind: "ADMITTED" }));
  it("every non-student role is staff and passes without a link", () => {
    for (const role of ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN", "MODERATOR", "CONTENT_MANAGER"]) expect(d({ role, link: null })).toEqual({ allowed: true, kind: "STAFF" });
  });
  it("students without a link, or not admitted, are refused", () => {
    expect(d({ link: null })).toEqual({ allowed: false, reason: "NO_PORTAL_LINK" });
    expect(d({ link: link({ admitted: false, status: "Shortlisted" }) })).toEqual({ allowed: false, reason: "NOT_ADMITTED" });
  });
  it("suspension beats everything, including staff", () => {
    expect(d({ suspended: true })).toEqual({ allowed: false, reason: "SUSPENDED" });
    expect(d({ suspended: true, role: "ADMIN" })).toEqual({ allowed: false, reason: "SUSPENDED" });
  });
  it("a confirmation older than the grace period is not trusted", () => {
    expect(d({ link: link({ checkedAt: new Date(now.getTime() - 3_599_000) }) }).allowed).toBe(true);
    expect(d({ link: link({ checkedAt: new Date(now.getTime() - 3_601_000) }) })).toEqual({ allowed: false, reason: "PORTAL_UNREACHABLE" });
  });
  it("needsRecheck uses the interval", () => {
    expect(needsRecheck(link({ checkedAt: new Date(now.getTime() - 599_000) }), now, 600)).toBe(false);
    expect(needsRecheck(link({ checkedAt: new Date(now.getTime() - 600_000) }), now, 600)).toBe(true);
  });
});

describe("gate cookie (edge-safe)", () => {
  const S = "a-long-auth-secret-for-tests-0123456789";
  const nowMs = 1_800_000_000_000;
  it("round-trips for the same user only", async () => {
    const c = await signGate("user-1", S, nowMs);
    expect(await verifyGate(c, "user-1", S, nowMs + 1000)).toBe(true);
    expect(await verifyGate(c, "user-2", S, nowMs + 1000)).toBe(false);
  });
  it("expires after the TTL", async () => {
    const c = await signGate("u", S, nowMs);
    expect(await verifyGate(c, "u", S, nowMs + (GATE_TTL_SECONDS - 1) * 1000)).toBe(true);
    expect(await verifyGate(c, "u", S, nowMs + (GATE_TTL_SECONDS + 2) * 1000)).toBe(false);
  });
  it("rejects tampering, wrong secret and junk", async () => {
    const c = await signGate("u", S, nowMs); const [exp, mac] = c.split(".");
    expect(await verifyGate(`${Number(exp) + 3600}.${mac}`, "u", S, nowMs)).toBe(false);          // extended expiry
    expect(await verifyGate(`${exp}.${mac.slice(0, -1)}0`, "u", S, nowMs)).toBe(false);
    expect(await verifyGate(c, "u", "another-secret-another-secret-123456", nowMs)).toBe(false);
    for (const junk of [undefined, null, "", "x", "1.2.3", "abc.def", `${exp}.`, ".x"]) expect(await verifyGate(junk as string, "u", S, nowMs)).toBe(false);
    expect(await verifyGate(c, "u", undefined, nowMs)).toBe(false);
    expect(await verifyGate(c, "", S, nowMs)).toBe(false);
    expect(GATE_COOKIE).toBe("cfrsi_gate");
  });
});

describe("session assertion", () => {
  const S = "auth-secret-for-assertions-0123456789ab"; const nowMs = 1_800_000_000_000;
  it("verifies a fresh assertion and returns the user id", () => expect(verifyAssertion(signAssertion("cku123", S, nowMs), S, nowMs + 5000)).toBe("cku123"));
  it("rejects expired, forged, re-targeted and junk assertions", () => {
    const a = signAssertion("cku123", S, nowMs);
    expect(verifyAssertion(a, S, nowMs + 31_000)).toBeNull();
    expect(verifyAssertion(a.replace("cku123", "admin1"), S, nowMs)).toBeNull();
    expect(verifyAssertion(a, "different-secret-different-secret-12", nowMs)).toBeNull();
    for (const junk of [undefined, 5, "", "a.b", "a.b.c.d", "u.1.zz", `u.${"9".repeat(20)}.${"0".repeat(64)}`]) expect(verifyAssertion(junk, S, nowMs)).toBeNull();
    expect(verifyAssertion(a, undefined, nowMs)).toBeNull();
  });
});

describe("paths", () => {
  it("keeps only the hand-off, staff login, auth, health and certificate verification public", () => {
    for (const p of ["/sso", "/gate", "/not-admitted", "/login", "/forgot-password", "/api/auth/session", "/api/auth/callback/portal", "/api/health", "/verify/CERT-1", "/_next/static/x.js", "/images/cfrsi-logo.jpg", "/favicon.ico"]) expect(isPublicPath(p), p).toBe(true);
  });
  it("gates the learning content and APIs, and does not match look-alike prefixes", () => {
    for (const p of ["/", "/dsa", "/dsa/bubble-sort", "/big-o", "/practice", "/dashboard", "/api/progress", "/api/problems", "/loginx", "/verifyx", "/ssoo", "/gate-keeper", "/api/authx", "/imagesx", "/register"]) expect(isPublicPath(p), p).toBe(false);
  });
  it("safeNext only allows same-site relative paths", () => {
    expect(safeNext("/dsa/bubble-sort?x=1")).toBe("/dsa/bubble-sort?x=1");
    for (const bad of [null, undefined, "", "dsa", "//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/gate?next=/x", "/gate", "/sso/x", "/a\nb"]) expect(safeNext(bad as string), String(bad)).toBe("/dashboard");
  });
});

describe("configuration", () => {
  const env = process.env as Record<string, string | undefined>;
  const withEnv = (vars: Record<string, string | undefined>, fn: () => void) => { const prev = { ...env }; Object.assign(env, vars); for (const k of Object.keys(vars)) if (vars[k] === undefined) delete env[k]; try { fn(); } finally { for (const k of Object.keys(vars)) { if (prev[k] === undefined) delete env[k]; else env[k] = prev[k]; } } };
  it("defaults point at the real CFRSI domains", () => withEnv({ PORTAL_URL: undefined }, () => { expect(portalUrl()).toBe("https://cfrsi.in"); expect(portalLoginUrl()).toBe("https://cfrsi.in/student/login?next=learn"); }));
  it("trims trailing slashes", () => withEnv({ PORTAL_URL: "https://cfrsi.in///" }, () => expect(portalUrl()).toBe("https://cfrsi.in")));
  it("secret must be 32+ characters", () => { withEnv({ PORTAL_SSO_SECRET: "short" }, () => expect(ssoSecret()).toBeNull()); withEnv({ PORTAL_SSO_SECRET: SECRET }, () => expect(ssoSecret()).toBe(SECRET)); withEnv({ PORTAL_SSO_SECRET: undefined }, () => expect(ssoSecret()).toBeNull()); });
  it("numeric settings fall back on bad values", () => { withEnv({ PORTAL_RECHECK_SECONDS: "abc", PORTAL_GRACE_SECONDS: "-5" }, () => { expect(recheckSeconds()).toBe(600); expect(graceSeconds()).toBe(3600); }); withEnv({ PORTAL_RECHECK_SECONDS: "30" }, () => expect(recheckSeconds()).toBe(30)); });
  it("user sign-in is the default; the portal admission gate is opt-in", () => {
    withEnv({ LEARN_REQUIRE_ADMISSION: undefined }, () => expect(admissionRequired()).toBe(false));
    withEnv({ LEARN_REQUIRE_ADMISSION: "0" }, () => expect(admissionRequired()).toBe(false));
    withEnv({ LEARN_REQUIRE_ADMISSION: "1" }, () => expect(admissionRequired()).toBe(true));
    withEnv({ NODE_ENV: "production", LEARN_REQUIRE_ADMISSION: undefined }, () => expect(admissionRequired()).toBe(false));
  });
  it("self-service sign-up is on by default, can be closed, and is never open in portal mode", () => {
    withEnv({ LEARN_REQUIRE_ADMISSION: undefined, ALLOW_LOCAL_REGISTRATION: undefined }, () => expect(localRegistrationAllowed()).toBe(true));
    withEnv({ LEARN_REQUIRE_ADMISSION: undefined, ALLOW_LOCAL_REGISTRATION: "0" }, () => expect(localRegistrationAllowed()).toBe(false));
    withEnv({ LEARN_REQUIRE_ADMISSION: "1", ALLOW_LOCAL_REGISTRATION: undefined }, () => expect(localRegistrationAllowed()).toBe(false));
    withEnv({ LEARN_REQUIRE_ADMISSION: "1", ALLOW_LOCAL_REGISTRATION: "1" }, () => expect(localRegistrationAllowed()).toBe(false));
  });
});
