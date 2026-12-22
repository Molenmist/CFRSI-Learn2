import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { createGroup, listGroups } from "@/lib/community/service";
import { groupSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const GET = api(async () => listGroups(await getSessionUser()));
export const POST = api(async (req) => {
  const user = await requireUser("Log in to create a group.");
  enforceRateLimit(`group:${user.id}`, 5, 3_600_000, "groups");
  return createGroup(user, await parseJsonBody(req, groupSchema));
}, 201);
