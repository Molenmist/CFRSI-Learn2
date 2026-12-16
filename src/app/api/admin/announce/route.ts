import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseJsonBody, enforceRateLimit } from "@/lib/route";
import { announce } from "@/lib/admin/service";
import { announceSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
export const POST = api(async (req) => {
  const actor = await requirePermission("announce.send");
  enforceRateLimit(`announce:${actor.id}`, 5, 3_600_000, "announcements");
  const { title, body } = await parseJsonBody(req, announceSchema);
  return announce(actor, title, body);
}, 201);
