// Pure rules for enrollment approval. No database access, so they are unit-testable.
import { can } from "@/lib/permissions";

export type EnrollmentStatus = "PENDING" | "APPROVED" | "REJECTED";

/** Admins review any course. A teacher reviews only the courses they own. Nobody else reviews. */
export function canReviewCourse(viewer: { id: string; role: string }, course: { ownerId: string | null }): boolean {
  if (!can(viewer.role, "enrollments.review")) return false;
  if (viewer.role === "ADMIN" || viewer.role === "SUPER_ADMIN") return true;
  return course.ownerId !== null && course.ownerId === viewer.id;
}

/** What a student's apply click does, given what already exists. */
export function nextOnApply(existing: EnrollmentStatus | null): "CREATE" | "REAPPLY" | "NOOP" {
  if (existing === null) return "CREATE";
  if (existing === "REJECTED") return "REAPPLY";
  return "NOOP"; // already pending or approved
}

export function isApproved(status: EnrollmentStatus | null | undefined): boolean {
  return status === "APPROVED";
}

export const STATUS_LABEL: Record<EnrollmentStatus, string> = {
  PENDING: "Waiting for approval",
  APPROVED: "Approved",
  REJECTED: "Not approved",
};
