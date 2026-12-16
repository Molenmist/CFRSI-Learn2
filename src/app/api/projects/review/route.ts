import { api } from "@/lib/handler";
import { requireUser } from "@/lib/route";
import { listForReview } from "@/lib/projects/service";

export const dynamic = "force-dynamic";
export const GET = api(async () => listForReview(await requireUser()));
