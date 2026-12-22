import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { changePasswordSchema } from "@/lib/validation/auth";
import { changePassword } from "@/lib/account/service";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  const user = await requireUser();
  enforceRateLimit(`chpw:${user.id}`, 5, 15 * 60_000, "password change attempts");
  const { currentPassword, newPassword } = await parseJsonBody(request, changePasswordSchema);
  await changePassword(user.id, currentPassword, newPassword);
  return { message: "Password changed." };
});
