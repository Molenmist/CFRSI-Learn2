import { accessSignature } from "./token";
import { portalUrl, ssoSecret } from "./config";

export interface PortalAccess { admitted: boolean; status: string; studentId: string | null; registrationId: string | null; batch: string | null }

export class PortalUnreachableError extends Error {
  constructor(message: string) { super(message); this.name = "PortalUnreachableError"; }
}

/** Asks the portal, server to server and signed, whether this student is currently admitted. */
export async function fetchPortalAccess(email: string, opts: { fetchImpl?: typeof fetch; nowMs?: number; timeoutMs?: number; secret?: string | null; baseUrl?: string } = {}): Promise<PortalAccess> {
  const secret = opts.secret === undefined ? ssoSecret() : opts.secret;
  if (!secret) throw new PortalUnreachableError("Portal secret is not configured.");
  const ts = Math.floor((opts.nowMs ?? Date.now()) / 1000);
  const url = `${opts.baseUrl ?? portalUrl()}/api/learn/access?email=${encodeURIComponent(email.trim().toLowerCase())}`;
  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)(url, {
      method: "GET", cache: "no-store", redirect: "error",
      headers: { "X-CFRSI-Timestamp": String(ts), "X-CFRSI-Signature": accessSignature(secret, ts, email), Accept: "application/json" },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
    });
  } catch {
    throw new PortalUnreachableError("Could not reach the portal.");
  }
  if (!res.ok) throw new PortalUnreachableError(`Portal answered ${res.status}.`);
  let j: Record<string, unknown>;
  try { j = await res.json(); } catch { throw new PortalUnreachableError("Portal sent an unreadable answer."); }
  if (typeof j.admitted !== "boolean" || typeof j.status !== "string") throw new PortalUnreachableError("Portal sent an unexpected answer.");
  const s = (v: unknown) => (typeof v === "string" ? v : null);
  return { admitted: j.admitted, status: j.status, studentId: s(j.student_id), registrationId: s(j.registration_id), batch: s(j.batch) };
}
