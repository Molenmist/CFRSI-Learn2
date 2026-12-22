import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { enrollmentSchema } from "@/lib/validation/profile";
import { applyToCourse, leaveCourse } from "@/lib/enrollment/service";

export const dynamic = "force-dynamic";

/** Apply to a course. The request stays PENDING until a teacher or admin approves it. */
export const POST = api(async (request) => {
  const user = await requireUser("Log in to apply to courses.");
  enforceRateLimit(`apply:${user.id}`, 20, 60_000, "enrollment requests");
  const { courseSlug } = await parseJsonBody(request, enrollmentSchema);
  return applyToCourse(user.id, courseSlug);
}, 201);

/** Leave a course or withdraw a pending request. */
export const DELETE = api(async (request) => {
  const user = await requireUser("Log in to manage enrollments.");
  const { courseSlug } = await parseJsonBody(request, enrollmentSchema);
  return leaveCourse(user.id, courseSlug);
});
