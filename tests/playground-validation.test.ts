import { describe, expect, it } from "vitest";
import { runPlaygroundSchema, saveProjectSchema, shareIdParam, shareSchema } from "@/lib/validation/playground";

const js = [{ name: "main.js", content: "console.log(1)" }];

describe("playground run schema", () => {
  it("accepts a valid project", () => {
    expect(runPlaygroundSchema.safeParse({ language: "javascript", files: js, stdin: "x" }).success).toBe(true);
  });
  it("rejects the web language (it never reaches the server) and unknown languages", () => {
    expect(runPlaygroundSchema.safeParse({ language: "web", files: js }).success).toBe(false);
    expect(runPlaygroundSchema.safeParse({ language: "ruby", files: js }).success).toBe(false);
  });
  it("rejects traversal in file names, duplicates, too many files and oversize content or input", () => {
    for (const files of [
      [{ name: "../x.js", content: "" }],
      [{ name: "a.js", content: "" }, { name: "a.js", content: "" }],
      Array.from({ length: 9 }, (_, i) => ({ name: `f${i}.js`, content: "" })),
      [{ name: "a.js", content: "x".repeat(65537) }],
    ]) expect(runPlaygroundSchema.safeParse({ language: "javascript", files }).success).toBe(false);
    expect(runPlaygroundSchema.safeParse({ language: "javascript", files: js, stdin: "x".repeat(65 * 1024) }).success).toBe(false);
  });
  it("rejects an entry that is not in the project and unknown fields", () => {
    expect(runPlaygroundSchema.safeParse({ language: "javascript", files: js, entry: "other.js" }).success).toBe(false);
    expect(runPlaygroundSchema.safeParse({ language: "javascript", files: js, timeLimitMs: 99999 }).success).toBe(false);
  });
});

describe("save, share and shareId schemas", () => {
  it("requires a title and accepts the web language", () => {
    expect(saveProjectSchema.safeParse({ title: "", language: "web", files: [{ name: "index.html", content: "" }] }).success).toBe(false);
    expect(saveProjectSchema.safeParse({ title: "Site", language: "web", files: [{ name: "index.html", content: "" }] }).success).toBe(true);
  });
  it("share toggles must be booleans", () => {
    expect(shareSchema.safeParse({ enabled: true }).success).toBe(true);
    expect(shareSchema.safeParse({ enabled: "yes" }).success).toBe(false);
  });
  it("share ids must look like random tokens", () => {
    expect(shareIdParam.safeParse("Abc123_-xyz789Q").success).toBe(true);
    expect(shareIdParam.safeParse("../etc/passwd").success).toBe(false);
    expect(shareIdParam.safeParse("short").success).toBe(false);
  });
});
