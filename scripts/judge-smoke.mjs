// Verifies the web app's view of the judge: JUDGE_URL reachable, JUDGE_TOKEN accepted, and each language runs.
// Usage: JUDGE_URL=http://127.0.0.1:4000 JUDGE_TOKEN=... node scripts/judge-smoke.mjs
const url = (process.env.JUDGE_URL || "").replace(/\/+$/, "");
const token = process.env.JUDGE_TOKEN || "";
if (!url || !token) { console.error("Set JUDGE_URL and JUDGE_TOKEN."); process.exit(2); }

const base = { stdin: "", timeLimitMs: 5000, memoryLimitMb: 128 };
const cases = [
  { name: "javascript", req: { ...base, language: "javascript", source: "console.log(2+3)" }, expect: "5" },
  { name: "python", req: { ...base, language: "python", source: "print(2+3)" }, expect: "5" },
  { name: "python stdin", req: { ...base, language: "python", source: "print(int(input())*2)", stdin: "21\n" }, expect: "42" },
  { name: "sql", req: { ...base, language: "sql", source: "SELECT n FROM t ORDER BY n;", stdin: "CREATE TABLE t(n INT); INSERT INTO t VALUES (2),(1);" }, expect: "n\n1\n2" },
  { name: "compile error is reported", req: { ...base, language: "python", source: "def (" }, check: (r) => r.compileError === true },
  { name: "infinite loop is killed", req: { ...base, timeLimitMs: 1000, language: "javascript", source: "while(true){}" }, check: (r) => r.timedOut === true },
  { name: "no network", req: { ...base, language: "python", source: "import socket\ns=socket.socket(); s.settimeout(2)\ntry:\n  s.connect(('1.1.1.1',80)); print('CONNECTED')\nexcept Exception: print('BLOCKED')" }, expect: "BLOCKED" },
];

let failed = 0;
const health = await fetch(`${url}/health`).then((r) => r.json()).catch(() => null);
console.log(health?.ok ? "health: ok (docker reachable)" : `health: FAILED ${JSON.stringify(health)}`);
if (!health?.ok) process.exit(1);

for (const c of cases) {
  let ok = false, note = "";
  try {
    const res = await fetch(`${url}/execute`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(c.req) });
    if (res.status === 401) note = "401: token mismatch";
    else if (!res.ok) note = `HTTP ${res.status}`;
    else {
      const r = await res.json();
      ok = c.check ? c.check(r) : r.stdout.trim() === c.expect && !r.internalError;
      if (!ok) note = `got ${JSON.stringify({ stdout: r.stdout.slice(0, 80), exitCode: r.exitCode, internalError: r.internalError })}`;
    }
  } catch (e) { note = String(e.message || e); }
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}${note ? "  " + note : ""}`);
}
process.exit(failed ? 1 : 0);
