import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { parseJsonBody } from "@/lib/route";
import { z } from "zod";
import { revokeCertificate } from "@/lib/admin/service";

export const dynamic = "force-dynamic";
export const POST = api<{ publicId: string }>(async (req, { publicId }) => {
  const actor = await requirePermission("certificates.manage");
  const { revoke } = await parseJsonBody(req, z.object({ revoke: z.boolean() }).strict());
  await revokeCertificate(actor, publicId, revoke);
  return { done: true };
});
