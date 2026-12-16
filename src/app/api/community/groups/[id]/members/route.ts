import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { inviteToGroup, joinGroup, leaveGroup } from "@/lib/community/service";
import { memberSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";
type P = { id: string };

// No username: join a public group yourself. With a username: the owner adds that member.
export const POST = api<P>(async (req, { id }) => {
  const user = await requireUser("Log in to join groups.");
  enforceRateLimit(`member:${user.id}`, 30, 3_600_000, "membership changes");
  const { username } = await parseJsonBody(req, memberSchema);
  if (username) await inviteToGroup(user, id, username);
  else await joinGroup(user, id);
  return { ok: true };
}, 201);

export const DELETE = api<P>(async (_r, { id }) => {
  const user = await requireUser();
  await leaveGroup(user, id);
  return { left: true };
});
