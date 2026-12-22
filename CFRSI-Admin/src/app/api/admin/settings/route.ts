import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseJsonBody } from "@/lib/route";
import { getSettings, putSetting } from "@/lib/admin/service";
import { settingsSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
export const GET = api(async () => {
  await requirePermission("settings.view");
  return getSettings();
});
export const PUT = api(async (req) => {
  const actor = await requirePermission("settings.manage");
  const { key, value } = await parseJsonBody(req, settingsSchema);
  await putSetting(actor, key, value);
  return { saved: true };
});
