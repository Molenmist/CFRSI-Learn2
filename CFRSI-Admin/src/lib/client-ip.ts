/**
 * Best-effort client address for rate limiting. Forwarding headers can be forged by any client unless a trusted
 * proxy overwrites them, so they are used only when TRUST_PROXY=true. Otherwise every request shares one "direct"
 * bucket, which makes the per-IP limit a global ceiling instead of a per-visitor one. Phase 8 deploys behind a proxy.
 */
export function clientIp(request: Request): string {
  if (process.env.TRUST_PROXY === "true") {
    const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const real = request.headers.get("x-real-ip")?.trim();
    const ip = fwd || real;
    if (ip && ip.length <= 64) return ip;
  }
  return "direct";
}
