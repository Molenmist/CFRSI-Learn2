import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { askAssistant, aiStatus } from "@/lib/ai/service";
import { aiSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const GET = api(async () => aiStatus());
export const POST = api(async (req) => {
  const user = await requireUser("Log in to use the assistant.");
  return askAssistant(user.id, await parseJsonBody(req, aiSchema));
});
