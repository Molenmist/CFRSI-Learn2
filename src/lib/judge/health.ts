export type JudgeStatus = "not_configured" | "ok" | "docker_unavailable" | "unreachable";

/** Asks the judge's unauthenticated GET /health. Reveals nothing about the judge beyond a coarse status. */
export async function checkJudge(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<{ status: JudgeStatus; tokenConfigured: boolean }> {
  const url = env.JUDGE_URL?.trim();
  const tokenConfigured = Boolean(env.JUDGE_TOKEN?.trim());
  if (!url) return { status: "not_configured", tokenConfigured };
  try {
    const res = await fetchImpl(`${url.replace(/\/+$/, "")}/health`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (res.ok) return { status: "ok", tokenConfigured };
    if (res.status === 503) return { status: "docker_unavailable", tokenConfigured };
    return { status: "unreachable", tokenConfigured };
  } catch {
    return { status: "unreachable", tokenConfigured };
  }
}
