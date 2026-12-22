import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseQuery } from "@/lib/route";
import { z } from "zod";
import { listReports } from "@/lib/community/service";

export const dynamic = "force-dynamic";
export const GET = api(async (req) => {
  await requirePermission("moderation.queue");
  const q = parseQuery(req.url, z.object({ status: z.enum(["OPEN", "ACTIONED", "DISMISSED"]).default("OPEN"), page: z.coerce.number().int().min(1).max(1000).default(1) }));
  return listReports(q.status, q.page);
});
