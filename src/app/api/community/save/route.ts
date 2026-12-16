import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { setSaved } from "@/lib/community/service";
import { saveSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

const handler = (on: boolean) => api(async (req) => {
  const user = await requireUser("Log in to save posts.");
  enforceRateLimit(`save:${user.id}`, 60, 60_000, "changes");
  await setSaved(user, (await parseJsonBody(req, saveSchema)).postId, on);
  return { saved: on };
});
export const POST = handler(true);
export const DELETE = handler(false);
