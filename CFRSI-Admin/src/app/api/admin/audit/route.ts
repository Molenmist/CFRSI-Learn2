import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseQuery } from "@/lib/route";
import { z } from "zod";
import { listAudit } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
export const GET = api(async (req) => {
  await requirePermission("audit.view");
  const q = parseQuery(req.url, z.object({ action: z.string().max(40).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }));
  return listAudit(q.page, q.action);
});
