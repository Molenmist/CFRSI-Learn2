/** Paths that stay reachable without admission. Everything else is behind the gate. */
const PUBLIC_PREFIXES = [
  "/sso", "/gate", "/not-admitted",           // hand-off and the explanation page
  "/login", "/forgot-password", "/reset-password",   // staff (instructor / admin) sign-in and recovery
  "/api/auth", "/api/health",                // Auth.js endpoints and health checks
  "/verify",                                 // anyone can verify a certificate by its public id
  "/_next", "/images", "/favicon.ico", "/robots.txt", "/sitemap.xml",
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** Only same-site relative paths are allowed as a post-gate destination (no open redirects, no loops). */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || raw[0] !== "/" || raw.startsWith("//") || raw.startsWith("/\\") || /[\u0000-\u001f]/.test(raw)) return "/dashboard";
  const path = raw.split("?")[0];
  if (path === "/gate" || path.startsWith("/gate/") || path === "/sso" || path.startsWith("/sso/")) return "/dashboard";
  return raw;
}
