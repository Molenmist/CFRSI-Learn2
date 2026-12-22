import { api } from "@/lib/handler";
import { requireUser } from "@/lib/route";
import { getAchievements } from "@/lib/gamification/service";

export const dynamic = "force-dynamic";
export const GET = api(async () => getAchievements((await requireUser()).id));
