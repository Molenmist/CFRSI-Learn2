import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { preferencesSchema } from "@/lib/validation/profile";
import { updateTheme } from "@/lib/account/service";

export const dynamic = "force-dynamic";

export const PUT = api(async (request) => {
  const user = await requireUser();
  const { theme } = await parseJsonBody(request, preferencesSchema);
  return updateTheme(user.id, theme);
});
