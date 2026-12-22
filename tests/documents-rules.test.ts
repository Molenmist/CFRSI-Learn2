import { describe, expect, it } from "vitest";
import { AI_REVIEW_CHARS, buildReviewPrompt, canUploadToCourse, canViewDocument, reviewableText, validateDocumentInput } from "@/lib/documents/rules";

const doc = (over: Partial<{ status: "PENDING_REVIEW" | "APPROVED" | "REJECTED"; kind: "SYLLABUS" | "NOTES" | "ASSIGNMENT" | "OTHER"; uploadedById: string | null }> = {}) =>
  ({ status: "APPROVED" as const, kind: "NOTES" as const, uploadedById: "t1", course: { ownerId: "t1" }, ...over });

describe("canUploadToCourse", () => {
  it("allows a teacher only on their own course, and admins anywhere", () => {
    expect(canUploadToCourse({ id: "t1", role: "INSTRUCTOR" }, { ownerId: "t1" })).toBe(true);
    expect(canUploadToCourse({ id: "t2", role: "INSTRUCTOR" }, { ownerId: "t1" })).toBe(false);
    expect(canUploadToCourse({ id: "a", role: "ADMIN" }, { ownerId: "t1" })).toBe(true);
  });
  it("denies students and moderators", () => {
    expect(canUploadToCourse({ id: "t1", role: "STUDENT" }, { ownerId: "t1" })).toBe(false);
    expect(canUploadToCourse({ id: "m", role: "MODERATOR" }, { ownerId: null })).toBe(false);
  });
});

describe("canViewDocument", () => {
  it("hides pending and rejected documents from students, even enrolled ones", () => {
    for (const status of ["PENDING_REVIEW", "REJECTED"] as const) {
      expect(canViewDocument({ id: "s", role: "STUDENT" }, doc({ status }), true)).toBe(false);
    }
  });
  it("shows an approved non-syllabus document only to approved-enrolled students", () => {
    expect(canViewDocument({ id: "s", role: "STUDENT" }, doc(), true)).toBe(true);
    expect(canViewDocument({ id: "s", role: "STUDENT" }, doc(), false)).toBe(false);
  });
  it("shows an approved syllabus to any signed-in user but not to guests", () => {
    expect(canViewDocument({ id: "s", role: "STUDENT" }, doc({ kind: "SYLLABUS" }), false)).toBe(true);
    expect(canViewDocument(null, doc({ kind: "SYLLABUS" }), true)).toBe(false);
  });
  it("lets the uploader, the course teacher and admins see unpublished documents", () => {
    const pending = doc({ status: "PENDING_REVIEW" });
    expect(canViewDocument({ id: "t1", role: "INSTRUCTOR" }, pending, false)).toBe(true);
    expect(canViewDocument({ id: "a", role: "ADMIN" }, pending, false)).toBe(true);
    expect(canViewDocument({ id: "t2", role: "INSTRUCTOR" }, pending, false)).toBe(false);
  });
});

describe("validateDocumentInput", () => {
  const ok = { title: "Week 1 notes", kind: "NOTES", bodyText: "x".repeat(30), hasFile: false };
  it("accepts text-only and file-only documents", () => {
    expect(validateDocumentInput(ok)).toBeNull();
    expect(validateDocumentInput({ ...ok, bodyText: "", hasFile: true })).toBeNull();
  });
  it("rejects bad titles, kinds, empty content and oversized text", () => {
    expect(validateDocumentInput({ ...ok, title: "ab" })).not.toBeNull();
    expect(validateDocumentInput({ ...ok, kind: "VIDEO" })).not.toBeNull();
    expect(validateDocumentInput({ ...ok, bodyText: "short" })).not.toBeNull();
    expect(validateDocumentInput({ ...ok, bodyText: "x".repeat(60_001) })).not.toBeNull();
  });
});

describe("AI review input", () => {
  it("reads text from the body and from txt/md files, but not from PDFs", () => {
    const bytes = new TextEncoder().encode("file text");
    expect(reviewableText("body", "md", bytes)).toBe("body\n\nfile text");
    expect(reviewableText(null, "pdf", bytes)).toBeNull();
    expect(reviewableText("  ", null, null)).toBeNull();
  });
  it("marks the document as untrusted data and truncates long text", () => {
    const p = buildReviewPrompt({ title: "T", kind: "SYLLABUS", courseTitle: "C", text: "y".repeat(AI_REVIEW_CHARS + 5) });
    expect(p.truncated).toBe(true);
    expect(p.system).toContain("untrusted data");
    expect(p.user).toContain("<document>");
    expect(p.user.length).toBeLessThan(AI_REVIEW_CHARS + 400);
  });
  it("does not truncate short text", () => {
    expect(buildReviewPrompt({ title: "T", kind: "NOTES", courseTitle: "C", text: "short" }).truncated).toBe(false);
  });
});
