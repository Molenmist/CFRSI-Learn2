import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LocalDiskStorage, isSafeKey } from "@/lib/storage/storage";
import { MAX_UPLOAD_BYTES, safeDisplayName, validateUpload } from "@/lib/storage/upload";

const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
const pdf = new TextEncoder().encode("%PDF-1.4 hello");
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
const txt = (s: string) => new TextEncoder().encode(s);

describe("validateUpload: type", () => {
  it("accepts allowed types whose content matches", () => {
    for (const [name, bytes] of [["a.zip", zip], ["a.pdf", pdf], ["a.png", png], ["notes.txt", txt("hi")], ["main.py", txt("print(1)")], ["x.json", txt("{}")]] as const) {
      expect(validateUpload(name, bytes).ok).toBe(true);
    }
  });
  it("rejects types that are not on the allow-list", () => {
    for (const name of ["virus.exe", "run.sh", "page.php", "pic.svg", "site.html", "noextension", "archive.tar.gz", "x.js.exe"]) {
      expect(validateUpload(name, txt("x")).ok).toBe(false);
    }
  });
  it("rejects a file whose bytes do not match its extension", () => {
    expect(validateUpload("fake.pdf", txt("not a pdf")).ok).toBe(false);
    expect(validateUpload("fake.png", zip).ok).toBe(false);
    expect(validateUpload("fake.zip", pdf).ok).toBe(false);
  });
  it("rejects binary data named as text", () => {
    expect(validateUpload("a.txt", new Uint8Array([104, 0, 105])).ok).toBe(false);
    expect(validateUpload("a.txt", new Uint8Array([0xff, 0xfe, 0xfd])).ok).toBe(false);
  });
});

describe("validateUpload: size", () => {
  it("rejects empty and oversized files, accepts the limit exactly", () => {
    expect(validateUpload("a.txt", new Uint8Array(0)).ok).toBe(false);
    expect(validateUpload("a.txt", new Uint8Array(MAX_UPLOAD_BYTES + 1).fill(97)).ok).toBe(false);
    expect(validateUpload("a.txt", new Uint8Array(MAX_UPLOAD_BYTES).fill(97)).ok).toBe(true);
  });
});

describe("path traversal", () => {
  it("reduces hostile file names to a harmless display name", () => {
    expect(safeDisplayName("../../etc/passwd")).toBe("passwd");
    expect(safeDisplayName("..\\..\\windows\\system32\\evil.txt")).toBe("evil.txt");
    expect(safeDisplayName("a\u0000b\nc.txt")).toBe("abc.txt");
    expect(safeDisplayName("")).toBe("upload");
    expect(safeDisplayName("/")).toBe("upload");
    expect(safeDisplayName(".hidden")).toBe("hidden");
    expect(safeDisplayName("x".repeat(500) + ".txt").length).toBeLessThanOrEqual(80);
  });
  it("validates the display name's extension, not the path", () => {
    const r = validateUpload("../../evil.exe", txt("x"));
    expect(r.ok).toBe(false);
    const ok = validateUpload("../../notes.txt", txt("x"));
    expect(ok.ok && ok.displayName).toBe("notes.txt");
  });
  it("only accepts server-shaped storage keys", () => {
    expect(isSafeKey("projects/abc123/user1-deadbeef.zip")).toBe(true);
    for (const bad of ["../x.zip", "/etc/passwd", "a/../../b.zip", "a//b.zip", "A/B.zip", "a/b", "a b.zip", "a\\b.zip", "a/b.zip/", "", "x".repeat(300) + ".zip", ".hidden.zip"]) {
      expect(isSafeKey(bad)).toBe(false);
    }
  });
});

describe("LocalDiskStorage", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lw-store-"));
  const store = new LocalDiskStorage(root);
  it("round-trips bytes and deletes", async () => {
    await store.put("projects/p1/u1-aa.zip", zip);
    expect(Array.from((await store.get("projects/p1/u1-aa.zip"))!)).toEqual(Array.from(zip));
    await store.delete("projects/p1/u1-aa.zip");
    expect(await store.get("projects/p1/u1-aa.zip")).toBeNull();
  });
  it("never overwrites an existing object", async () => {
    await store.put("projects/p1/u1-bb.zip", zip);
    await expect(store.put("projects/p1/u1-bb.zip", pdf)).rejects.toThrow();
  });
  it("refuses traversal keys for every operation and writes nothing outside the root", async () => {
    const outside = path.join(root, "..", "escaped.zip");
    await expect(store.put("../escaped.zip", zip)).rejects.toThrow();
    await expect(store.get("../escaped.zip")).rejects.toThrow();
    await expect(store.delete("../escaped.zip")).rejects.toThrow();
    expect(() => store.resolve("a/../../escaped.zip")).toThrow();
    expect(fs.existsSync(outside)).toBe(false);
  });
});
