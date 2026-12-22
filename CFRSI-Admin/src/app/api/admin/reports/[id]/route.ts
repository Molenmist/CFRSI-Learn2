import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseJsonBody } from "@/lib/route";
import { actOnReport } from "@/lib/community/service";
import { reportActionSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
export const POST = api<{ id: string }>(async (req, { id }) => {
  const mod = await requirePermission("moderation.act");
  const { action, note } = await parseJsonBody(req, reportActionSchema);
  await actOnReport(mod, id, action, note);
  return { done: true };
});
