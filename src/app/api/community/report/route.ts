import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { reportContent } from "@/lib/community/service";
import { reportSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const POST = api(async (req) => {
  const user = await requireUser("Log in to report content.");
  enforceRateLimit(`report:${user.id}`, 10, 3_600_000, "reports");
  await reportContent(user, await parseJsonBody(req, reportSchema));
  return { reported: true };
}, 201);
