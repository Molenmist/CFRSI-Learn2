import { api } from "@/lib/handler";
import { parseQuery, enforceRateLimit } from "@/lib/route";
import { z } from "zod";
import { requireUser } from "@/lib/route";
import { ENTITIES, listEntity, saveEntity, type Entity } from "@/lib/admin/content";
import { ServiceError } from "@/lib/service-error";

export const dynamic = "force-dynamic";
const entityOf = (e: string): Entity => {
  if (!(ENTITIES as readonly string[]).includes(e)) throw new ServiceError(404, "NOT_FOUND", "Unknown content type.");
  return e as Entity;
};
// Permission is decided inside the service per entity: content.manage for everything, or ownership for instructors.
export const GET = api<{ entity: string }>(async (req, { entity }) => listEntity(entityOf(entity), await requireUser(), parseQuery(req.url, z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) })).page));
export const POST = api<{ entity: string }>(async (req, { entity }) => {
  const user = await requireUser();
  enforceRateLimit(`content:${user.id}`, 60, 60_000, "content changes");
  const body = await req.json().catch(() => { throw new ServiceError(400, "BAD_JSON", "Send valid JSON."); });
  return saveEntity(entityOf(entity), user, null, body);
}, 201);
