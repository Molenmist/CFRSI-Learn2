import { api } from "@/lib/handler";
import { requireUser } from "@/lib/route";
import { deleteDocument } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export const DELETE = api<{ id: string }>(async (_request, { id }) => {
  const user = await requireUser();
  return deleteDocument(user, id);
});
