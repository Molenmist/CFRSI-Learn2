import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { acceptAnswer } from "@/lib/community/service";
import { acceptSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser();
  await acceptAnswer(user.id, id, (await parseJsonBody(req, acceptSchema)).replyId);
  return { accepted: true };
});
