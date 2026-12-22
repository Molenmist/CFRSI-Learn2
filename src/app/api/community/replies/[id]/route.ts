import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { editReply } from "@/lib/community/service";
import { editReplySchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const PATCH = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser();
  enforceRateLimit(`reply-edit:${user.id}`, 20, 600_000, "edits");
  await editReply(user.id, id, (await parseJsonBody(req, editReplySchema)).body);
  return { updated: true };
});
