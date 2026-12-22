import { describe, expect, it } from "vitest";
import { signInFromPortal, refreshAccess } from "@/lib/portal/service";
import { PortalUnreachableError, fetchPortalAccess, type PortalAccess } from "@/lib/portal/client";
import { accessSignature } from "@/lib/portal/token";
import { NOW, SECRET, T0, claims, fakeStore, sign } from "./helpers";

const go = (s: ReturnType<typeof fakeStore>, token: string, secret: string | null = SECRET) => signInFromPortal(s.store, token, { secret, now: NOW });

describe("signInFromPortal: provisioning", () => {
  it("creates a STUDENT account, links it, and approves enrolment in the program's course", async () => {
    const s = fakeStore();
    const r = await go(s, sign(claims()));
    expect(r.ok).toBe(true);
    const u = [...s.users.values()][0];
    expect(u).toMatchObject({ email: "asha@example.com", role: "STUDENT", name: "Asha Rao" });
    expect(s.links.get(u.id)).toMatchObject({ portalStudentId: "7", admitted: true, batchCode: "AI", status: "Admitted" });
    expect(s.enrollments.get(`${u.id}:AI`)).toEqual({ approved: true, note: "Admitted via the CFRSI portal" });
  });
  it("signing in again reuses the same account instead of creating a duplicate", async () => {
    const s = fakeStore();
    const a = await go(s, sign(claims({ jti: "jti-aaaa-0001" }))), b = await go(s, sign(claims({ jti: "jti-bbbb-0002" })));
    expect(a.ok && b.ok && a.user.id === b.user.id).toBe(true);
    expect(s.users.size).toBe(1); expect(s.links.size).toBe(1);
  });
  it("a program change in the portal moves the enrolment to the new course", async () => {
    const s = fakeStore();
    await go(s, sign(claims({ jti: "jti-aaaa-0001" }))); await go(s, sign(claims({ jti: "jti-bbbb-0002", batch: "ML" })));
    const u = [...s.users.values()][0];
    expect(s.links.get(u.id)?.batchCode).toBe("ML"); expect(s.enrollments.get(`${u.id}:ML`)?.approved).toBe(true);
  });
});

describe("signInFromPortal: refusals leave no trace", () => {
  it("rejects a forged, expired or unconfigured token before touching storage", async () => {
    for (const [label, token, secret, code] of [
      ["forged", sign(claims(), "y".repeat(40)), SECRET, "BAD_SIGNATURE"], ["expired", sign(claims({ iat: T0 - 500, exp: T0 - 440 })), SECRET, "EXPIRED"],
      ["unconfigured", sign(claims()), null, "NOT_CONFIGURED"], ["garbage", "garbage", SECRET, "MALFORMED"],
    ] as const) {
      const s = fakeStore(); const r = await go(s, token, secret);
      expect(r, label).toEqual({ ok: false, code }); expect(s.calls, label).toEqual([]);
    }
  });
  it("a token can be used only once", async () => {
    const s = fakeStore(); const t = sign(claims());
    expect((await go(s, t)).ok).toBe(true);
    expect(await go(s, t)).toEqual({ ok: false, code: "REPLAYED" });
    expect(s.users.size).toBe(1);
  });
  it("a valid token for a student who is not admitted never creates an account", async () => {
    for (const status of ["New", "Shortlisted", "Contacted", "Rejected", "admitted", ""]) {
      const s = fakeStore(); const r = await go(s, sign(claims({ status: status || "x" })));
      expect(r, status).toEqual({ ok: false, code: "NOT_ADMITTED" }); expect(s.users.size, status).toBe(0); expect(s.links.size, status).toBe(0);
    }
  });
  it("an unknown program is refused", async () => {
    const s = fakeStore(); expect(await go(s, sign(claims({ batch: "XX" })))).toEqual({ ok: false, code: "UNKNOWN_PROGRAM" }); expect(s.users.size).toBe(0);
  });
});

describe("signInFromPortal: account-takeover protection (the portal does not verify email ownership)", () => {
  it("never links to an existing unlinked student account with the same email", async () => {
    const s = fakeStore(); s.addUser({ email: "asha@example.com", name: "Legacy Asha" });
    expect(await go(s, sign(claims()))).toEqual({ ok: false, code: "ACCOUNT_CONFLICT" });
    expect(s.links.size).toBe(0); expect(s.enrollments.size).toBe(0);
  });
  it("never links to a staff account, whatever its role", async () => {
    for (const role of ["ADMIN", "SUPER_ADMIN", "INSTRUCTOR", "MODERATOR", "CONTENT_MANAGER"]) {
      const s = fakeStore(); s.addUser({ email: "asha@example.com", role });
      expect(await go(s, sign(claims())), role).toEqual({ ok: false, code: "ACCOUNT_CONFLICT" }); expect(s.links.size, role).toBe(0);
    }
  });
  it("a link whose account was later promoted to staff cannot sign in as staff", async () => {
    const s = fakeStore(); const u = s.addUser({ email: "asha@example.com", role: "ADMIN" }); s.addLink(u.id);
    expect(await go(s, sign(claims()))).toEqual({ ok: false, code: "ACCOUNT_CONFLICT" });
  });
  it("a different portal student with the same email cannot take over a linked account", async () => {
    const s = fakeStore(); await go(s, sign(claims({ jti: "jti-aaaa-0001" })));
    expect(await go(s, sign(claims({ jti: "jti-bbbb-0002", sub: "99" })))).toEqual({ ok: false, code: "ACCOUNT_CONFLICT" });
    expect(s.users.size).toBe(1);
  });
  it("a suspended account cannot sign in", async () => {
    const s = fakeStore(); const u = s.addUser({ email: "asha@example.com", suspended: true }); s.addLink(u.id);
    expect(await go(s, sign(claims()))).toEqual({ ok: false, code: "SUSPENDED" });
  });
});

describe("signInFromPortal: withdrawal", () => {
  it("a not-admitted token for a linked student withdraws their access and enrolment", async () => {
    const s = fakeStore(); await go(s, sign(claims({ jti: "jti-aaaa-0001" })));
    const u = [...s.users.values()][0];
    expect(await go(s, sign(claims({ jti: "jti-bbbb-0002", status: "Rejected" })))).toEqual({ ok: false, code: "NOT_ADMITTED" });
    expect(s.links.get(u.id)).toMatchObject({ admitted: false, status: "Rejected" });
    expect(s.enrollments.get(`${u.id}:AI`)).toEqual({ approved: false, note: "Admission withdrawn in the CFRSI portal" });
  });
});

describe("refreshAccess (the authoritative check used by /gate)", () => {
  const deps = (over: Record<string, unknown> = {}) => ({ now: NOW, recheckSeconds: 600, graceSeconds: 3600, fetchAccess: null, ...over });
  const access = (over: Partial<PortalAccess> = {}): PortalAccess => ({ admitted: true, status: "Admitted", studentId: "7", registrationId: "CFRSI-2612-ABC123", batch: "AI", ...over });
  const ago = (sec: number) => new Date(NOW.getTime() - sec * 1000);
  function student(checkedSecAgo = 10, linkOver = {}) { const s = fakeStore(); const u = s.addUser({ email: "asha@example.com" }); s.addLink(u.id, { checkedAt: ago(checkedSecAgo), ...linkOver }); return { s, u }; }

  it("staff pass without any link or network call", async () => {
    const s = fakeStore(); const u = s.addUser({ email: "t@x.org", role: "INSTRUCTOR" }); let called = false;
    expect(await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => { called = true; return access(); } }))).toEqual({ allowed: true, kind: "STAFF" });
    expect(called).toBe(false);
  });
  it("unknown users and students without a link are refused", async () => {
    const s = fakeStore(); expect(await refreshAccess(s.store, "nope", deps())).toEqual({ allowed: false, reason: "NO_PORTAL_LINK" });
    const u = s.addUser({ email: "a@b.co" }); expect(await refreshAccess(s.store, u.id, deps())).toEqual({ allowed: false, reason: "NO_PORTAL_LINK" });
  });
  it("a recently confirmed student passes without asking the portal again", async () => {
    const { s, u } = student(10); let calls = 0;
    expect((await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => { calls++; return access(); } }))).allowed).toBe(true); expect(calls).toBe(0);
  });
  it("a stale confirmation is re-asked, and the answer is stored", async () => {
    const { s, u } = student(900); let asked = "";
    const d = await refreshAccess(s.store, u.id, deps({ fetchAccess: async (e: string) => { asked = e; return access(); } }));
    expect(d.allowed).toBe(true); expect(asked).toBe("asha@example.com");
    expect(s.links.get(u.id)?.checkedAt).toEqual(NOW); expect(s.enrollments.get(`${u.id}:AI`)?.approved).toBe(true);
  });
  it("withdrawal in the portal removes access and the enrolment on the next check", async () => {
    const { s, u } = student(900);
    const d = await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => access({ admitted: false, status: "Contacted" }) }));
    expect(d).toEqual({ allowed: false, reason: "NOT_ADMITTED" });
    expect(s.links.get(u.id)).toMatchObject({ admitted: false, status: "Contacted" }); expect(s.enrollments.get(`${u.id}:AI`)?.approved).toBe(false);
  });
  it("is refused if the portal now maps this email to a different student", async () => {
    const { s, u } = student(900);
    expect(await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => access({ studentId: "123" }) }))).toEqual({ allowed: false, reason: "NOT_ADMITTED" });
  });
  it("if the portal is unreachable, the last confirmation is trusted only within the grace period", async () => {
    const down = async () => { throw new PortalUnreachableError("down"); };
    const within = student(1800); expect((await refreshAccess(within.s.store, within.u.id, deps({ fetchAccess: down }))).allowed).toBe(true);
    expect(within.s.links.get(within.u.id)?.checkedAt).toEqual(ago(1800));        // a failed check must not refresh the timestamp
    const beyond = student(4000); expect(await refreshAccess(beyond.s.store, beyond.u.id, deps({ fetchAccess: down }))).toEqual({ allowed: false, reason: "PORTAL_UNREACHABLE" });
  });
  it("unexpected errors are not swallowed", async () => {
    const { s, u } = student(900);
    await expect(refreshAccess(s.store, u.id, deps({ fetchAccess: async () => { throw new TypeError("bug"); } }))).rejects.toThrow("bug");
  });
  it("without a portal configured (development) the stored state decides", async () => {
    const adm = student(900); expect((await refreshAccess(adm.s.store, adm.u.id, deps({ graceSeconds: 99999 }))).allowed).toBe(true);
    const no = student(10, { admitted: false, status: "New" }); expect(await refreshAccess(no.s.store, no.u.id, deps())).toEqual({ allowed: false, reason: "NOT_ADMITTED" });
  });
  it("a suspended student is refused even when the portal says admitted", async () => {
    const { s, u } = student(900); s.users.set(u.id, { ...s.users.get(u.id)!, suspended: true });
    expect(await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => access() }))).toEqual({ allowed: false, reason: "SUSPENDED" });
  });
  it("ignores an unknown program code from the portal and keeps the stored one", async () => {
    const { s, u } = student(900); await refreshAccess(s.store, u.id, deps({ fetchAccess: async () => access({ batch: "ZZ" }) }));
    expect(s.links.get(u.id)?.batchCode).toBe("AI");
  });
});

describe("fetchPortalAccess (signed server-to-server request)", () => {
  const ok = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
  it("sends a signed request and parses the answer", async () => {
    let url = "", headers: Record<string, string> = {};
    const r = await fetchPortalAccess("Asha@Example.com", { secret: SECRET, nowMs: T0 * 1000, baseUrl: "https://cfrsi.in", fetchImpl: (async (u: string, init: RequestInit) => { url = u; headers = init.headers as Record<string, string>; return new Response(JSON.stringify({ admitted: true, status: "Admitted", student_id: "7", registration_id: "R1", batch: "AI" })); }) as unknown as typeof fetch });
    expect(url).toBe("https://cfrsi.in/api/learn/access?email=asha%40example.com");
    expect(headers["X-CFRSI-Timestamp"]).toBe(String(T0)); expect(headers["X-CFRSI-Signature"]).toBe(accessSignature(SECRET, T0, "asha@example.com"));
    expect(r).toEqual({ admitted: true, status: "Admitted", studentId: "7", registrationId: "R1", batch: "AI" });
  });
  it("treats every failure as 'unreachable', never as 'admitted'", async () => {
    const bad = async (f: typeof fetch) => fetchPortalAccess("a@b.co", { secret: SECRET, baseUrl: "https://x", fetchImpl: f }).then(() => "resolved", (e) => (e instanceof PortalUnreachableError ? "unreachable" : `other:${e}`));
    expect(await bad(ok({ error: "unauthorized" }, 401) as unknown as typeof fetch)).toBe("unreachable");
    expect(await bad(ok({}, 500) as unknown as typeof fetch)).toBe("unreachable");
    expect(await bad(ok({ admitted: "yes", status: "Admitted" }) as unknown as typeof fetch)).toBe("unreachable");
    expect(await bad((async () => new Response("<html>oops</html>")) as unknown as typeof fetch)).toBe("unreachable");
    expect(await bad((async () => { throw new TypeError("network down"); }) as unknown as typeof fetch)).toBe("unreachable");
    await expect(fetchPortalAccess("a@b.co", { secret: null, baseUrl: "https://x" })).rejects.toBeInstanceOf(PortalUnreachableError);
  });
});
