import { api } from "@/lib/handler";
import { getSessionUser } from "@/lib/session";
import { listProjects } from "@/lib/projects/service";

export const dynamic = "force-dynamic";
export const GET = api(async () => listProjects((await getSessionUser())?.id ?? null));
