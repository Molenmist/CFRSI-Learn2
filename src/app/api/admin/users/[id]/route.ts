import { api } from "@/lib/handler";
import { requirePermission } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/route";
import { changeRole, setSuspended } from "@/lib/admin/service";
import { roleChangeSchema, suspendSchema } from "@/lib/validation/admin";

export const dynamic = "force-dynamic";
// PATCH { role } changes a role. PATCH { suspended } suspends or restores an account. Rank rules are enforced in the service.
export const PATCH = api<{ id: string }>(async (req, { id }) => {
  const actor = await requirePermission("users.view");
  enforceRateLimit(`admin-user:${actor.id}`, 60, 60_000, "changes");
  const raw = await req.json().catch(() => null);
  if (raw && typeof raw === "object" && "role" in raw) {
    const parsed = roleChangeSchema.safeParse(raw);
    if (!parsed.success) throw new (await import("@/lib/service-error")).ServiceError(400, "VALIDATION_ERROR", "Unknown role.");
    await changeRole(actor, id, parsed.data.role);
  } else {
    const parsed = suspendSchema.safeParse(raw);
    if (!parsed.success) throw new (await import("@/lib/service-error")).ServiceError(400, "VALIDATION_ERROR", "Send { role } or { suspended }.");
    await setSuspended(actor, id, parsed.data.suspended, parsed.data.reason);
  }
  return { updated: true };
});
