import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, parseQuery } from "@/lib/route";
import { z } from "zod";
import { listNotifications, markRead } from "@/lib/notifications";
import { notifySchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const user = await requireUser("Log in to see notifications.");
  const { page } = parseQuery(req.url, z.object({ page: z.coerce.number().int().min(1).max(500).default(1) }));
  return listNotifications(user.id, page);
});
// Marks one notification (with id) or all of the caller's notifications read.
export const POST = api(async (req) => {
  const user = await requireUser();
  await markRead(user.id, (await parseJsonBody(req, notifySchema)).id);
  return { ok: true };
});
