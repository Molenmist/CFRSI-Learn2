import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { analytics } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
export const GET = api(async () => {
  await requirePermission("analytics.view");
  return analytics();
});
