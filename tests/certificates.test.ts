import { describe, expect, it } from "vitest";
import { generatePublicId, isValidPublicId, normalizePublicId } from "@/lib/certificates/id";
import { buildCertificatePdf } from "@/lib/certificates/pdf";

describe("certificate ids", () => {
  it("has the documented shape and only unambiguous characters", () => {
    const id = generatePublicId(new Uint8Array(12).map((_, i) => i * 21));
    expect(id).toMatch(/^LW-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(isValidPublicId(id)).toBe(true);
    expect(id.slice(3)).not.toMatch(/[ILOU]/);
  });
  it("different random input gives different ids", () => {
    expect(generatePublicId(new Uint8Array(12).fill(1))).not.toBe(generatePublicId(new Uint8Array(12).fill(2)));
  });
  it("requires 12 random bytes", () => {
    expect(() => generatePublicId(new Uint8Array(5))).toThrow();
  });
  it("validates and normalises user input", () => {
    expect(isValidPublicId("LW-ABCD-EFGH-JKMN")).toBe(true);
    for (const bad of ["", "LW-ABCD-EFGH", "lw-abcd-efgh-jkmn", "LW-ABCD-EFGH-JKMI", "XX-ABCD-EFGH-JKMN", "LW-ABCD-EFGH-JKMN-"]) expect(isValidPublicId(bad)).toBe(false);
    expect(isValidPublicId(normalizePublicId("  lw-abcd-efgh-jkmn "))).toBe(true);
  });
});

describe("certificate PDF", () => {
  const input = { recipientName: "Ada Lovelace", title: "HTML Fundamentals", publicId: "LW-ABCD-EFGH-JKMN", issuedAt: new Date("2026-03-11T00:00:00Z"), verifyUrl: "https://example.org/verify/LW-ABCD-EFGH-JKMN", kind: "COURSE" as const };
  const text = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

  it("is a PDF whose cross-reference table points at every object", () => {
    const s = text(buildCertificatePdf(input));
    expect(s.startsWith("%PDF-1.4")).toBe(true);
    expect(s.trimEnd().endsWith("%%EOF")).toBe(true);
    const xrefPos = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(xrefPos, xrefPos + 4)).toBe("xref");
    const entries = [...s.slice(xrefPos).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
    expect(entries).toHaveLength(6);
    entries.forEach((off, i) => expect(s.slice(off, off + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  });
  it("states who, what, when, the id, and that it is not accredited", () => {
    const s = text(buildCertificatePdf(input));
    for (const needle of ["Ada Lovelace", "HTML Fundamentals", "2026-03-11", "LW-ABCD-EFGH-JKMN", "verify/LW-ABCD-EFGH-JKMN", "not an accredited qualification", "CFRSI Learn"]) expect(s).toContain(needle);
  });
  it("escapes PDF syntax in names so content cannot break the document", () => {
    const s = text(buildCertificatePdf({ ...input, recipientName: "Bob (the) \\ Builder" }));
    expect(s).toContain("Bob \\(the\\) \\\\ Builder");
  });
  it("replaces characters outside Latin-1 instead of corrupting the file", () => {
    const bytes = buildCertificatePdf({ ...input, recipientName: "李雷 Zoë" });
    expect(Math.max(...bytes)).toBeLessThanOrEqual(255);
    expect(text(bytes)).toContain("?? Zoë".replace("ë", String.fromCharCode(0xeb)));
  });
  it("adapts the wording to skill certificates", () => {
    expect(text(buildCertificatePdf({ ...input, kind: "SKILL" }))).toContain("Certificate of Skill Achievement");
  });
});
