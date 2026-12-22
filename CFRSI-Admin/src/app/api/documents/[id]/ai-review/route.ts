import { api } from "@/lib/handler";
import { requireUser } from "@/lib/route";
import { rerunAiReview } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export const POST = api<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  return rerunAiReview(user, id);
});
