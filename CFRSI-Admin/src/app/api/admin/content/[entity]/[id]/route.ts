import { api } from "@/lib/handler";
import { enforceRateLimit } from "@/lib/route";
import { requireUser } from "@/lib/route";
import { ENTITIES, deleteEntity, getEntity, saveEntity, type Entity } from "@/lib/admin/content";
import { ServiceError } from "@/lib/service-error";

export const dynamic = "force-dynamic";
type P = { entity: string; id: string };
const entityOf = (e: string): Entity => {
  if (!(ENTITIES as readonly string[]).includes(e)) throw new ServiceError(404, "NOT_FOUND", "Unknown content type.");
  return e as Entity;
};
export const GET = api<P>(async (_r, { entity, id }) => getEntity(entityOf(entity), await requireUser(), id));
export const PUT = api<P>(async (req, { entity, id }) => {
  const user = await requireUser();
  enforceRateLimit(`content:${user.id}`, 60, 60_000, "content changes");
  const body = await req.json().catch(() => { throw new ServiceError(400, "BAD_JSON", "Send valid JSON."); });
  return saveEntity(entityOf(entity), user, id, body);
});
export const DELETE = api<P>(async (req, { entity, id }) => {
  const user = await requireUser();
  if (new URL(req.url).searchParams.get("confirm") !== "yes") throw new ServiceError(400, "CONFIRM_REQUIRED", "Add ?confirm=yes to delete. Deleting cascades to learner data.");
  await deleteEntity(entityOf(entity), user, id);
  return { deleted: true };
});
