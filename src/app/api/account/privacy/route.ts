import { z } from "zod";
import { api } from "@/lib/handler";
import { requireUser, parseJsonBody } from "@/lib/route";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const schema = z.object({ profileVisibility: z.enum(["PUBLIC", "PRIVATE"]) }).strict();

export const PUT = api(async (request) => {
  const user = await requireUser();
  const { profileVisibility } = await parseJsonBody(request, schema);
  await prisma.user.update({ where: { id: user.id }, data: { profileVisibility } });
  return { profileVisibility };
});
