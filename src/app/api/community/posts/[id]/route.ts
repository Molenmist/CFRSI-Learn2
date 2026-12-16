import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { editPost, getThread } from "@/lib/community/service";
import { editPostSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";
type P = { id: string };

export const GET = api<P>(async (_r, { id }) => getThread(id, await getSessionUser()));

export const PATCH = api<P>(async (req, { id }) => {
  const user = await requireUser();
  enforceRateLimit(`post-edit:${user.id}`, 20, 600_000, "edits");
  await editPost(user.id, id, await parseJsonBody(req, editPostSchema));
  return { updated: true };
});
