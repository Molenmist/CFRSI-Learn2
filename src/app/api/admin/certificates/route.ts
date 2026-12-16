import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseQuery } from "@/lib/route";
import { z } from "zod";
import { listCertificates } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
export const GET = api(async (req) => {
  await requirePermission("certificates.manage");
  return listCertificates(parseQuery(req.url, z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) })).page);
});
