import { describe, expect, it } from "vitest";
import { gateAction } from "@/lib/portal/gate-logic";

const base = { search: "", userId: "u1", gateOk: true, admissionRequired: true };
const a = (over: Partial<Parameters<typeof gateAction>[0]> & { pathname: string }) => gateAction({ ...base, ...over });

describe("gate decisions", () => {
  it("public paths are always allowed, signed in or not", () => {
    for (const pathname of ["/sso", "/not-admitted", "/login", "/verify/C1", "/api/auth/session", "/api/health", "/gate"]) {
      expect(a({ pathname, userId: null, gateOk: false }), pathname).toEqual({ type: "allow" });
      expect(a({ pathname, gateOk: false }), pathname).toEqual({ type: "allow" });
    }
  });
  it("visitors without a session are sent to the CFRSI portal, not to a Learn sign-up", () => {
    for (const pathname of ["/", "/dsa", "/dsa/bubble-sort", "/big-o", "/practice", "/dashboard", "/register", "/learn/ai"]) expect(a({ pathname, userId: null }), pathname).toEqual({ type: "portal-login" });
    expect(a({ pathname: "/dsa", userId: undefined }).type).toBe("portal-login");
    expect(a({ pathname: "/dsa", userId: "" }).type).toBe("portal-login");
  });
  it("unauthenticated API calls get a 401, never a redirect", () => {
    for (const pathname of ["/api/progress", "/api/problems", "/api/judge/run"]) expect(a({ pathname, userId: null }), pathname).toEqual({ type: "api-unauthenticated" });
  });
  it("a signed-in user with a fresh gate cookie passes", () => {
    for (const pathname of ["/", "/dsa/bubble-sort", "/big-o", "/practice/two-sum"]) expect(a({ pathname }), pathname).toEqual({ type: "allow" });
  });
  it("a signed-in user without a fresh cookie is re-checked via /gate and returned to where they were going", () => {
    expect(a({ pathname: "/dsa/bubble-sort", search: "?x=1&y=2", gateOk: false })).toEqual({ type: "gate", next: "/dsa/bubble-sort?x=1&y=2" });
    expect(a({ pathname: "/", gateOk: false })).toEqual({ type: "gate", next: "/" });
  });
  it("APIs are not redirected to /gate (they are enforced inside getSessionUser)", () => {
    expect(a({ pathname: "/api/progress", gateOk: false })).toEqual({ type: "allow" });
  });
  it("the gate can be switched off in development only for signed-in users, and never lets anonymous visitors in", () => {
    expect(a({ pathname: "/dsa", gateOk: false, admissionRequired: false })).toEqual({ type: "allow" });
    expect(a({ pathname: "/dsa", userId: null, admissionRequired: false }).type).not.toBe("allow");
  });
  it("with the gate off (development), anonymous visitors go to Learn's own sign-in, keeping where they were going", () => {
    expect(a({ pathname: "/dsa/bubble-sort", search: "?x=1", userId: null, admissionRequired: false })).toEqual({ type: "local-login", next: "/dsa/bubble-sort?x=1" });
    expect(a({ pathname: "/", userId: null, admissionRequired: false })).toEqual({ type: "local-login", next: "/" });
    expect(a({ pathname: "/api/progress", userId: null, admissionRequired: false })).toEqual({ type: "api-unauthenticated" });
  });
  it("/register is reachable without a session only when the gate is off AND local sign-up is enabled", () => {
    expect(a({ pathname: "/register", userId: null, admissionRequired: false, localRegistration: true })).toEqual({ type: "allow" });
    expect(a({ pathname: "/register/", userId: null, admissionRequired: false, localRegistration: true })).toEqual({ type: "allow" });
    expect(a({ pathname: "/register", userId: null, admissionRequired: false, localRegistration: false }).type).toBe("local-login");
    expect(a({ pathname: "/register", userId: null, admissionRequired: true, localRegistration: true })).toEqual({ type: "portal-login" });
    expect(a({ pathname: "/registerx", userId: null, admissionRequired: false, localRegistration: true }).type).toBe("local-login");
  });
  it("production behaviour is unchanged: anonymous visitors always go to the portal and /register is closed", () => {
    for (const pathname of ["/", "/dsa", "/register"]) expect(a({ pathname, userId: null, admissionRequired: true, localRegistration: true }), pathname).toEqual({ type: "portal-login" });
  });
  it("look-alike public prefixes are not public", () => {
    for (const pathname of ["/loginx", "/ssoo", "/gatekeeper", "/not-admitted-ever", "/verifyx", "/api/authz"]) expect(a({ pathname, userId: null }).type, pathname).not.toBe("allow");
  });
});
