import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { audit } from "@/lib/authz";
import { notify } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { getStorage } from "@/lib/storage/storage";
import { validateUpload } from "@/lib/storage/upload";
import { AiError, createProvider, getAiConfig } from "@/lib/ai/provider";
import { buildReviewPrompt, canUploadToCourse, canViewDocument, isAdminRole, reviewableText, validateDocumentInput, type DocumentKind } from "@/lib/documents/rules";
import { can } from "@/lib/permissions";

export interface Viewer { id: string; role: string }

const DOC_SELECT = {
  id: true, title: true, kind: true, status: true, bodyText: true, fileName: true, fileType: true, fileSize: true, createdAt: true,
  uploadedById: true, aiStatus: true, aiReview: true, aiNote: true, reviewNote: true,
  course: { select: { id: true, slug: true, title: true, ownerId: true } },
  uploadedBy: { select: { name: true } },
} as const;

export async function createDocument(viewer: Viewer, input: { courseSlug: string; title: string; kind: string; bodyText: string; file?: { name: string; bytes: Uint8Array } | null }) {
  const course = await prisma.course.findUnique({ where: { slug: input.courseSlug }, select: { id: true, title: true, ownerId: true } });
  if (!course) throw new ServiceError(404, "NOT_FOUND", "Course not found.");
  if (!canUploadToCourse(viewer, course)) throw new ServiceError(403, "FORBIDDEN", "You can only add documents to courses you teach.");
  const bad = validateDocumentInput({ title: input.title, kind: input.kind, bodyText: input.bodyText, hasFile: !!input.file });
  if (bad) throw new ServiceError(400, "VALIDATION_ERROR", bad);

  let fileData: { fileKey: string; fileName: string; fileType: string; fileSize: number; ext: string } | null = null;
  if (input.file) {
    const check = validateUpload(input.file.name, input.file.bytes);
    if (!check.ok) throw new ServiceError(400, "BAD_FILE", check.error);
    // The key is generated here; no client value becomes part of a path.
    const fileKey = `documents/${course.id.slice(-12).toLowerCase().replace(/[^a-z0-9]/g, "x")}/${randomBytes(10).toString("hex")}.${check.ext}`;
    await getStorage().put(fileKey, input.file.bytes);
    fileData = { fileKey, fileName: check.displayName, fileType: check.mime, fileSize: input.file.bytes.length, ext: check.ext };
  }

  const doc = await prisma.courseDocument.create({
    data: {
      courseId: course.id, uploadedById: viewer.id, title: input.title.trim(), kind: input.kind as DocumentKind,
      bodyText: input.bodyText.trim() || null,
      ...(fileData ? { fileKey: fileData.fileKey, fileName: fileData.fileName, fileType: fileData.fileType, fileSize: fileData.fileSize } : {}),
    },
    select: { id: true },
  });
  await runAiReview(doc.id, fileData ? { ext: fileData.ext, bytes: input.file!.bytes } : null);
  return { id: doc.id };
}

/**
 * Asks the configured AI provider for an advisory review. Never throws: with no provider, or on provider failure,
 * the document is marked UNAVAILABLE and goes to the admin for a manual decision. Nothing is simulated.
 * The document text and the review are not logged.
 */
export async function runAiReview(documentId: string, file: { ext: string; bytes: Uint8Array } | null): Promise<void> {
  const doc = await prisma.courseDocument.findUnique({ where: { id: documentId }, select: { id: true, title: true, kind: true, bodyText: true, fileKey: true, course: { select: { title: true } } } });
  if (!doc) return;
  const set = (data: { aiStatus: "COMPLETED" | "UNAVAILABLE"; aiReview?: string | null; aiNote?: string | null }) =>
    prisma.courseDocument.update({ where: { id: doc.id }, data: { ...data, aiReviewedAt: new Date() } });

  const cfg = getAiConfig();
  if (!cfg) return void (await set({ aiStatus: "UNAVAILABLE", aiNote: "AI is not configured on this server. An admin must review this by hand." }));

  let bytes = file?.bytes ?? null;
  let ext = file?.ext ?? null;
  if (!bytes && doc.fileKey) {
    ext = doc.fileKey.split(".").pop() ?? null;
    bytes = await getStorage().get(doc.fileKey);
  }
  const text = reviewableText(doc.bodyText, ext, bytes);
  if (!text) return void (await set({ aiStatus: "UNAVAILABLE", aiNote: "The AI can only read text. This file type needs a manual review." }));

  const uploader = await prisma.courseDocument.findUnique({ where: { id: doc.id }, select: { uploadedById: true } });
  const rl = rateLimit(`doc-ai:${uploader?.uploadedById ?? "x"}`, 15, 3_600_000);
  if (!rl.allowed) return void (await set({ aiStatus: "UNAVAILABLE", aiNote: "AI review limit reached for this hour. An admin can re-run it later." }));

  const { system, user, truncated } = buildReviewPrompt({ title: doc.title, kind: doc.kind, courseTitle: doc.course.title, text });
  try {
    const review = await createProvider(cfg).complete({ system, user, maxTokens: 900 });
    await set({ aiStatus: "COMPLETED", aiReview: review.slice(0, 4000), aiNote: truncated ? "Only the first part of a long document was reviewed." : null });
  } catch (e) {
    const code = e instanceof AiError ? e.code : "UNKNOWN";
    await set({ aiStatus: "UNAVAILABLE", aiNote: `The AI review failed (${code}). An admin can re-run it.` });
  }
}

export async function rerunAiReview(viewer: Viewer, documentId: string) {
  const doc = await prisma.courseDocument.findUnique({ where: { id: documentId }, select: { uploadedById: true, course: { select: { ownerId: true } } } });
  if (!doc) throw new ServiceError(404, "NOT_FOUND", "Document not found.");
  const allowed = can(viewer.role, "documents.review") || doc.uploadedById === viewer.id || doc.course.ownerId === viewer.id;
  if (!allowed) throw new ServiceError(403, "FORBIDDEN", "You may not re-run this review.");
  await runAiReview(documentId, null);
  return { id: documentId };
}

export async function decideDocument(viewer: Viewer, documentId: string, approve: boolean, note?: string) {
  if (!can(viewer.role, "documents.review")) throw new ServiceError(403, "FORBIDDEN", "Only admins approve documents.");
  const doc = await prisma.courseDocument.findUnique({ where: { id: documentId }, select: { id: true, title: true, status: true, uploadedById: true, course: { select: { slug: true, title: true } } } });
  if (!doc) throw new ServiceError(404, "NOT_FOUND", "Document not found.");
  if (doc.status !== "PENDING_REVIEW") throw new ServiceError(409, "ALREADY_DECIDED", "This document has already been decided.");
  const status = approve ? "APPROVED" : "REJECTED";
  const res = await prisma.courseDocument.updateMany({
    where: { id: doc.id, status: "PENDING_REVIEW" },
    data: { status, reviewedById: viewer.id, reviewedAt: new Date(), reviewNote: note?.slice(0, 300) || null },
  });
  if (res.count !== 1) throw new ServiceError(409, "ALREADY_DECIDED", "This document has already been decided.");
  await audit(viewer.id, approve ? "document.approve" : "document.reject", "document", doc.id, `${approve ? "Approved" : "Rejected"} "${doc.title.slice(0, 80)}" for ${doc.course.slug}`);
  if (doc.uploadedById) {
    await notify(doc.uploadedById, {
      type: "SYSTEM", title: approve ? "Document approved" : "Document not approved",
      body: approve ? `"${doc.title}" is now visible to students of ${doc.course.title}.` : `"${doc.title}" was not approved.${note ? ` Note: ${note.slice(0, 200)}` : ""}`,
      href: "/instructor/materials",
    });
  }
  return { id: doc.id, status };
}

async function approvedEnrollment(userId: string, courseId: string) {
  return (await prisma.enrollment.count({ where: { userId, courseId, status: "APPROVED" } })) > 0;
}

/** Student space: approved documents for the viewer's approved courses, plus approved syllabi of every published course. */
export async function listMaterialsFor(viewer: Viewer) {
  const mine = await prisma.enrollment.findMany({ where: { userId: viewer.id, status: "APPROVED" }, select: { courseId: true } });
  const ids = mine.map((e) => e.courseId);
  return prisma.courseDocument.findMany({
    where: { status: "APPROVED", course: { published: true }, OR: [{ courseId: { in: ids } }, { kind: "SYLLABUS" }] },
    orderBy: [{ course: { title: "asc" } }, { kind: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, kind: true, fileName: true, createdAt: true, course: { select: { slug: true, title: true } } },
  });
}

export async function listPendingDocuments(viewer: Viewer) {
  if (!can(viewer.role, "documents.review")) throw new ServiceError(403, "FORBIDDEN", "Only admins approve documents.");
  return prisma.courseDocument.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { createdAt: "asc" }, take: 50, select: DOC_SELECT });
}

export async function listOwnDocuments(viewer: Viewer) {
  if (!can(viewer.role, "documents.upload")) throw new ServiceError(403, "FORBIDDEN", "You may not manage documents.");
  const where = isAdminRole(viewer.role) ? {} : { OR: [{ uploadedById: viewer.id }, { course: { ownerId: viewer.id } }] };
  return prisma.courseDocument.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, select: DOC_SELECT });
}

export async function uploadableCourses(viewer: Viewer) {
  if (!can(viewer.role, "documents.upload")) return [];
  return prisma.course.findMany({ where: isAdminRole(viewer.role) ? {} : { ownerId: viewer.id }, orderBy: { title: "asc" }, select: { slug: true, title: true } });
}

/** Loads one document if the viewer may see it. A document they may not see looks like a missing one. */
export async function getDocumentFor(viewer: Viewer | null, id: string) {
  const doc = await prisma.courseDocument.findUnique({ where: { id }, select: { ...DOC_SELECT, fileKey: true } });
  if (!doc) throw new ServiceError(404, "NOT_FOUND", "Document not found.");
  const approved = viewer ? await approvedEnrollment(viewer.id, doc.course.id) : false;
  if (!canViewDocument(viewer, doc, approved)) throw new ServiceError(404, "NOT_FOUND", "Document not found.");
  return doc;
}

export async function readDocumentFile(viewer: Viewer | null, id: string) {
  const doc = await getDocumentFor(viewer, id);
  if (!doc.fileKey || !doc.fileName || !doc.fileType) throw new ServiceError(404, "NOT_FOUND", "This document has no file.");
  const bytes = await getStorage().get(doc.fileKey);
  if (!bytes) throw new ServiceError(404, "NOT_FOUND", "The file is missing from storage.");
  return { bytes, fileName: doc.fileName, mime: doc.fileType };
}

export async function deleteDocument(viewer: Viewer, id: string) {
  const doc = await prisma.courseDocument.findUnique({ where: { id }, select: { id: true, fileKey: true, uploadedById: true, title: true } });
  if (!doc) throw new ServiceError(404, "NOT_FOUND", "Document not found.");
  if (!(can(viewer.role, "documents.review") || doc.uploadedById === viewer.id)) throw new ServiceError(403, "FORBIDDEN", "You may not delete this document.");
  await prisma.courseDocument.delete({ where: { id } });
  if (doc.fileKey) await getStorage().delete(doc.fileKey);
  await audit(viewer.id, "document.delete", "document", id, `Deleted "${doc.title.slice(0, 80)}"`);
  return { id };
}
