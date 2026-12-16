import { z } from "zod";
import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { decideEnrollment } from "@/lib/enrollment/service";

export const dynamic = "force-dynamic";
const schema = z.object({ approve: z.boolean(), note: z.string().trim().max(300).optional() }).strict();

// Authorization (admin, or the teacher who owns the course) is decided in the service from the database role.
export const POST = api<{ id: string }>(async (request, { id }) => {
  const user = await requireUser();
  const { approve, note } = await parseJsonBody(request, schema);
  return decideEnrollment(user, id, approve, note);
});
