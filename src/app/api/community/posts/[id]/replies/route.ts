import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { createReply } from "@/lib/community/service";
import { replySchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser("Log in to reply.");
  enforceRateLimit(`reply:${user.id}`, 20, 600_000, "replies");
  return createReply(user, { postId: id, ...(await parseJsonBody(req, replySchema)) });
}, 201);
