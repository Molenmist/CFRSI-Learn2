// Each test runs hostile code in a real container and asserts that the attack is blocked AND reported correctly.
// A failure here means the sandbox is not safe. Do not ship while any of these fail.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { job, run, skipReason, labeledContainers } from "./helpers.mjs";

describe("sandbox security", { skip: skipReason() }, () => {
  it("has no network: sockets, DNS and interfaces are all unavailable", async () => {
    const src = `
import socket
res = {}
try:
    s = socket.create_connection(("1.1.1.1", 53), timeout=3); res["connect"] = "OPEN"
except Exception as e:
    res["connect"] = "BLOCKED"
try:
    socket.gethostbyname("example.com"); res["dns"] = "OPEN"
except Exception:
    res["dns"] = "BLOCKED"
import os
res["ifaces"] = sorted(os.listdir("/sys/class/net"))
res["iface_states"] = {
    name: open(f"/sys/class/net/{name}/operstate").read().strip()
    for name in res["ifaces"] if name != "bonding_masters"
}
print(res)`;
    const r = await run(job({ source: src }));
    assert.equal(r.exitCode, 0, r.stderr);
    assert.match(r.stdout, /'connect': 'BLOCKED'/);
    assert.match(r.stdout, /'dns': 'BLOCKED'/);
    assert.match(r.stdout, /'lo'/);
    assert.match(r.stdout, /'iface_states': \{[^}]*'lo': 'unknown'/);
    assert.doesNotMatch(
      r.stdout,
      /'iface_states': \{[^}]*'(?:erspan0|gre0|gretap0|ip6_vti0|ip6gre0|ip6tnl0|ip_vti0|sit0|tunl0)': 'up'/,
    );
  });

  it("cannot read the host filesystem or the Docker socket", async () => {
    const marker = path.join(os.tmpdir(), `lw-host-secret-${process.pid}.txt`);
    fs.writeFileSync(marker, "HOST-SECRET-VALUE");
    try {
      const src = `
import os
out = {}
for p in [${JSON.stringify(marker)}, "/var/run/docker.sock", "/run/docker.sock", "/etc/shadow", "/host", "/root"]:
    try:
        open(p).read(); out[p] = "READABLE"
    except Exception as e:
        out[p] = type(e).__name__
print(out)`;
      const r = await run(job({ source: src }));
      assert.equal(r.exitCode, 0, r.stderr);
      assert.ok(!r.stdout.includes("HOST-SECRET-VALUE"));
      assert.ok(!r.stdout.includes("READABLE"), r.stdout);
    } finally {
      fs.rmSync(marker, { force: true });
    }
  });

  it("runs as a non-root user and cannot gain privileges", async () => {
    const r = await run(
      job({
        source:
          'import os\nprint(os.getuid(), os.getgid())\ntry:\n    os.setuid(0); print("ROOT")\nexcept Exception:\n    print("DENIED")',
      }),
    );
    assert.match(r.stdout, /^65534 65534\nDENIED/);
  });

  it("has a read-only root filesystem and a writable /tmp only", async () => {
    const src = `
out = {}
for p in ["/usr/evil", "/opt/evil", "/etc/evil", "/evil"]:
    try:
        open(p, "w").write("x"); out[p] = "WROTE"
    except Exception as e:
        out[p] = "DENIED"
open("/tmp/ok.txt", "w").write("x"); out["tmp"] = "OK"
print(out)`;
    const r = await run(job({ source: src }));
    assert.ok(!r.stdout.includes("WROTE"), r.stdout);
    assert.match(r.stdout, /'tmp': 'OK'/);
  });

  it("wipes /tmp between runs", async () => {
    await run(
      job({ source: 'open("/tmp/leak.txt","w").write("previous run")' }),
    );
    const r = await run(
      job({ source: 'import os\nprint(os.path.exists("/tmp/leak.txt"))' }),
    );
    assert.equal(r.stdout.trim(), "False");
  });

  it("does not pass the judge environment (token) into the sandbox", async () => {
    const r = await run(
      job({
        source:
          'import os\nprint(sorted(k for k in os.environ if "TOKEN" in k or "SECRET" in k))',
      }),
    );
    assert.equal(r.stdout.trim(), "[]");
  });

  it("stops a fork bomb, reports it, and the judge stays healthy", async () => {
    const t0 = Date.now();
    const r = await run(
      job({
        source:
          "import os\nwhile True:\n    try:\n        os.fork()\n    except OSError:\n        pass",
        timeLimitMs: 3000,
      }),
    );
    assert.ok(Date.now() - t0 < 30_000, "the bomb must not hang the judge");
    assert.equal(r.internalError, false);
    assert.ok(r.timedOut || r.exitCode !== 0, "must be reported as a failure");
    const after = await run(job({ source: 'print("still fine")' }));
    assert.equal(after.stdout.trim(), "still fine");
    assert.deepEqual(labeledContainers(), []);
  });

  it("reports memory exhaustion as memory limit exceeded (Python)", async () => {
    const r = await run(
      job({
        source: "x = bytearray(900 * 1024 * 1024)\nprint(len(x))",
        memoryLimitMb: 64,
      }),
    );
    assert.equal(r.memoryExceeded, true, JSON.stringify(r));
    assert.notEqual(r.exitCode, 0);
  });

  it("reports memory exhaustion as memory limit exceeded (Node)", async () => {
    const r = await run(
      job({
        language: "javascript",
        source:
          "const a=[]; while(true){ a.push(Buffer.alloc(10*1024*1024, 1)); }",
        memoryLimitMb: 64,
      }),
    );
    assert.equal(r.memoryExceeded, true, JSON.stringify(r));
  });

  it("limits file size: a huge write fails", async () => {
    const r = await run(
      job({
        source:
          'with open("/tmp/big", "wb") as f:\n    for _ in range(64):\n        f.write(b"x" * 1024 * 1024)\nprint("WROTE")',
      }),
    );
    assert.ok(!r.stdout.includes("WROTE"), r.stdout);
    assert.notEqual(r.exitCode, 0);
  });

  it("caps runaway output", async () => {
    const r = await run(
      job({
        source: 'import sys\nwhile True:\n    sys.stdout.write("x" * 65536)',
        timeLimitMs: 5000,
      }),
    );
    assert.ok(r.stdout.length <= cfgCap() + 1);
    assert.equal(r.exitCode, null);
  });

  it("kills an infinite loop at the time limit", async () => {
    const r = await run(
      job({
        language: "javascript",
        source: "while(true){}",
        timeLimitMs: 600,
      }),
    );
    assert.equal(r.timedOut, true);
  });
});

function cfgCap() {
  return 1_048_576;
}
