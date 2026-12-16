import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseQuery } from "@/lib/route";
import { z } from "zod";
import { listUsers } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
export const GET = api(async (req) => {
  await requirePermission("users.view");
  const q = parseQuery(req.url, z.object({ q: z.string().max(80).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) }));
  return listUsers(q.q, q.page);
});
