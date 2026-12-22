import { prisma } from "@/lib/prisma";
import { pageUser } from "@/lib/page-auth";
import { ProfileForm } from "@/components/account/profile-form";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { id } = await pageUser();
  const u = await prisma.user.findUniqueOrThrow({ where: { id }, select: { name: true, username: true, bio: true, skills: true, profileVisibility: true } });
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Your profile</h1>
      <ProfileForm initial={{ name: u.name ?? "", username: u.username ?? "", bio: u.bio ?? "", skills: u.skills, profileVisibility: u.profileVisibility }} />
    </main>
  );
}
