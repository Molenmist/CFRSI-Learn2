import { api } from "@/lib/handler";
import { getSessionUser } from "@/lib/session";
import { getGroup } from "@/lib/community/service";

export const dynamic = "force-dynamic";

export const GET = api<{ id: string }>(async (_r, { id }) => getGroup(id, await getSessionUser()));
