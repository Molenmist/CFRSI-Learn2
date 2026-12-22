import { isPublicPath } from "./paths";

export type GateAction =
  | { type: "allow" }
  | { type: "portal-login" }                    // no session: send the visitor to the CFRSI portal
  | { type: "local-login"; next: string }       // no session and the gate is off (development): Learn's own /login
  | { type: "api-unauthenticated" }             // no session on an API call: 401 JSON
  | { type: "gate"; next: string };             // session but no fresh gate cookie: re-check through /gate

/** The whole middleware decision as a pure function, so every branch can be tested. */
export function gateAction(i: { pathname: string; search: string; userId: string | null | undefined; gateOk: boolean; admissionRequired: boolean; localRegistration?: boolean }): GateAction {
  if (isPublicPath(i.pathname)) return { type: "allow" };
  const isApi = i.pathname.startsWith("/api/");
  // Development only (admissionRequired is always true in production): with the gate off and local sign-up enabled,
  // the register page is reachable without a session, so a local test account can be created.
  if (!i.admissionRequired && i.localRegistration && (i.pathname === "/register" || i.pathname.startsWith("/register/"))) return { type: "allow" };
  if (!i.userId) {
    if (isApi) return { type: "api-unauthenticated" };
    // Anonymous visitors still never see content. In production they go to the CFRSI portal; with the gate off
    // (development) they go to Learn's own sign-in instead of an address that may not be reachable from this machine.
    return i.admissionRequired ? { type: "portal-login" } : { type: "local-login", next: i.pathname + i.search };
  }
  if (!i.admissionRequired || isApi || i.gateOk) return { type: "allow" };   // APIs are enforced inside getSessionUser()
  return { type: "gate", next: i.pathname + i.search };
}
