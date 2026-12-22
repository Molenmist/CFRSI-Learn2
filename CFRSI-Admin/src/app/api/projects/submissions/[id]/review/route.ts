import { api } from "@/lib/handler";
import { requireUser } from "@/lib/route";
import { parseJsonBody, enforceRateLimit } from "@/lib/route";
import { reviewSubmission } from "@/lib/projects/service";
import { reviewSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
export const POST = api<{ id: string }>(async (req, { id }) => {
  const reviewer = await requireUser();
  enforceRateLimit(`review:${reviewer.id}`, 60, 60_000, "reviews");
  await reviewSubmission(reviewer, id, await parseJsonBody(req, reviewSchema));
  return { reviewed: true };
});
