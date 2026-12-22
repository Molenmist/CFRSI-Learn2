import { describe, expect, it } from "vitest";
import { checkJudge } from "@/lib/judge/health";

const resp = (status: number) => (async () => new Response("{}", { status })) as unknown as typeof fetch;

describe("checkJudge", () => {
  it("reports not_configured without JUDGE_URL", async () => {
    expect((await checkJudge({})).status).toBe("not_configured");
  });
  it("reports ok, docker_unavailable and unreachable", async () => {
    const env = { JUDGE_URL: "http://judge:4000/", JUDGE_TOKEN: "t" };
    expect((await checkJudge(env, resp(200))).status).toBe("ok");
    expect((await checkJudge(env, resp(503))).status).toBe("docker_unavailable");
    expect((await checkJudge(env, resp(500))).status).toBe("unreachable");
    expect((await checkJudge(env, (async () => { throw new Error("down"); }) as unknown as typeof fetch)).status).toBe("unreachable");
  });
  it("never returns the token", async () => {
    const r = await checkJudge({ JUDGE_URL: "http://judge:4000", JUDGE_TOKEN: "super-secret-token" }, resp(200));
    expect(JSON.stringify(r)).not.toContain("super-secret-token");
  });
});
