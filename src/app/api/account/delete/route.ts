import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { deleteAccountSchema } from "@/lib/validation/account";
import { deleteAccount } from "@/lib/account/service";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  const user = await requireUser();
  enforceRateLimit(`delacct:${user.id}`, 5, 15 * 60_000, "attempts");
  const { password } = await parseJsonBody(request, deleteAccountSchema);
  await deleteAccount(user.id, password);
  return { message: "Account deleted." };
});
