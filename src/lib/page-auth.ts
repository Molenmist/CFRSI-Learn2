import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { can, type Permission } from "@/lib/permissions";

/** For server pages. The role comes from the database, so a stale session cookie cannot open a staff page. */
export async function pageUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect("/login");
  return u;
}
export async function pagePermission(p: Permission): Promise<SessionUser> {
  const u = await pageUser();
  if (!can(u.role, p)) redirect("/dashboard?forbidden=1");
  return u;
}
