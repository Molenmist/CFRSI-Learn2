import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import { ConsoleEmailProvider, ResendEmailProvider, getEmailProvider } from "@/lib/email/provider";

describe("provider selection", () => {
  it("falls back to the console without a key", () => {
    expect(getEmailProvider({}).name).toBe("console");
    expect(getEmailProvider({ EMAIL_API_KEY: "k" }).name).toBe("console"); // from address missing
  });
  it("uses Resend when key and sender are set", () => {
    expect(getEmailProvider({ EMAIL_API_KEY: "k", EMAIL_FROM: "a@b.c" }).name).toBe("resend");
  });
});

describe("console provider", () => {
  it("logs the message in development and reports it was not really sent", async () => {
    const lines: string[] = [];
    const r = await new ConsoleEmailProvider(true, (l) => lines.push(l)).send({ to: "a@b.c", subject: "Hi", text: "BODY" });
    expect(r.sent).toBe(false);
    expect(lines.join("\n")).toContain("BODY");
  });
  it("never logs the body in production mode", async () => {
    const lines: string[] = [];
    await new ConsoleEmailProvider(false, (l) => lines.push(l)).send({ to: "a@b.c", subject: "Hi", text: "SECRET-BODY" });
    expect(lines.join("\n")).not.toContain("SECRET-BODY");
  });
});

describe("Resend provider", () => {
  let server: http.Server;
  let base = "";
  let status = 200;
  const seen: { headers: http.IncomingHttpHeaders; body: any }[] = [];
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => { seen.push({ headers: req.headers, body: JSON.parse(raw) }); res.statusCode = status; res.end("{}"); });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterAll(() => server.close());

  it("posts the message with a bearer token", async () => {
    const r = await new ResendEmailProvider("key-1", "CFRSI Learn <no-reply@x.test>", base).send({ to: "u@x.test", subject: "S", text: "T" });
    expect(r.sent).toBe(true);
    expect(seen.at(-1)!.headers.authorization).toBe("Bearer key-1");
    expect(seen.at(-1)!.body).toEqual({ from: "CFRSI Learn <no-reply@x.test>", to: ["u@x.test"], subject: "S", text: "T" });
  });
  it("reports failures without throwing and without leaking the key", async () => {
    status = 422;
    const r = await new ResendEmailProvider("key-SECRET", "a@b.c", base).send({ to: "u@x.test", subject: "S", text: "T" });
    expect(r.sent).toBe(false);
    expect(r.detail).not.toContain("key-SECRET");
    const down = await new ResendEmailProvider("k", "a@b.c", "http://127.0.0.1:1").send({ to: "u@x.test", subject: "S", text: "T" });
    expect(down.sent).toBe(false);
  });
});
