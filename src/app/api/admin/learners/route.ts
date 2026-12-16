import { api } from "@/lib/handler";
import { parseQuery } from "@/lib/route";
import { z } from "zod";
import { requireUser } from "@/lib/route";
import { learnersFor } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
// Admins and content managers see every learner. Instructors see learners of their own courses only (checked in the service).
export const GET = api(async (req) => learnersFor(await requireUser(), parseQuery(req.url, z.object({ page: z.coerce.number().int().min(1).max(1000).default(1) })).page));
