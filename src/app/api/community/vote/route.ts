import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { setVote } from "@/lib/community/service";
import { voteSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const POST = api(async (req) => {
  const user = await requireUser("Log in to vote.");
  enforceRateLimit(`vote:${user.id}`, 60, 60_000, "votes");
  const v = await parseJsonBody(req, voteSchema);
  return setVote(user, v.targetType, v.targetId, v.value);
});
