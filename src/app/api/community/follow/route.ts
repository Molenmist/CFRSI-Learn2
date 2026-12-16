import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { setFollow } from "@/lib/community/service";
import { followSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

const handler = (on: boolean) => api(async (req) => {
  const user = await requireUser("Log in to follow.");
  enforceRateLimit(`follow:${user.id}`, 60, 60_000, "follow changes");
  const v = await parseJsonBody(req, followSchema);
  await setFollow(user, v.targetType, v.targetId, on);
  return { following: on };
});
export const POST = handler(true);
export const DELETE = handler(false);
