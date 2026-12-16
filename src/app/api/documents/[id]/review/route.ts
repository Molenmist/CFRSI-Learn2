import { z } from "zod";
import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { decideDocument } from "@/lib/documents/service";

export const dynamic = "force-dynamic";
const schema = z.object({ approve: z.boolean(), note: z.string().trim().max(300).optional() }).strict();

export const POST = api<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { approve, note } = await parseJsonBody(request, schema);
  return decideDocument(user, id, approve, note);
});
