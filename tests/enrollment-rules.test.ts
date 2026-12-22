import { describe, expect, it } from "vitest";
import { canReviewCourse, nextOnApply, isApproved } from "@/lib/enrollment/rules";

describe("canReviewCourse", () => {
  const course = { ownerId: "t1" };
  it("lets admins and super admins review any course", () => {
    expect(canReviewCourse({ id: "a", role: "ADMIN" }, course)).toBe(true);
    expect(canReviewCourse({ id: "s", role: "SUPER_ADMIN" }, { ownerId: null })).toBe(true);
  });
  it("lets a teacher review only courses they own", () => {
    expect(canReviewCourse({ id: "t1", role: "INSTRUCTOR" }, course)).toBe(true);
    expect(canReviewCourse({ id: "t2", role: "INSTRUCTOR" }, course)).toBe(false);
    expect(canReviewCourse({ id: "t2", role: "INSTRUCTOR" }, { ownerId: null })).toBe(false);
  });
  it("never lets students, moderators or content managers review", () => {
    for (const role of ["STUDENT", "MODERATOR", "CONTENT_MANAGER", "ROOT", ""]) {
      expect(canReviewCourse({ id: "t1", role }, course)).toBe(false);
    }
  });
});

describe("nextOnApply and isApproved", () => {
  it("creates a request, re-opens a rejected one, and ignores duplicates", () => {
    expect(nextOnApply(null)).toBe("CREATE");
    expect(nextOnApply("REJECTED")).toBe("REAPPLY");
    expect(nextOnApply("PENDING")).toBe("NOOP");
    expect(nextOnApply("APPROVED")).toBe("NOOP");
  });
  it("only APPROVED counts as enrolled", () => {
    expect(isApproved("APPROVED")).toBe(true);
    expect(isApproved("PENDING")).toBe(false);
    expect(isApproved("REJECTED")).toBe(false);
    expect(isApproved(null)).toBe(false);
  });
});
