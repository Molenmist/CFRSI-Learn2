import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { profileSchema } from "@/lib/validation/profile";
import { updateProfile } from "@/lib/account/service";

export const dynamic = "force-dynamic";

export const PUT = api(async (request) => {
  const user = await requireUser();
  const input = await parseJsonBody(request, profileSchema);
  return updateProfile(user.id, input);
});
