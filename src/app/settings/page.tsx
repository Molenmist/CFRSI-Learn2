import { prisma } from "@/lib/prisma";
import { pageUser } from "@/lib/page-auth";
import { ChangePasswordForm, ThemeForm, PrivacyForm, DeleteAccountForm } from "@/components/account/settings-forms";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { id } = await pageUser();
  const u = await prisma.user.findUniqueOrThrow({ where: { id }, select: { theme: true, profileVisibility: true } });
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <ThemeForm initial={u.theme} />
      <PrivacyForm initial={u.profileVisibility} />
      <ChangePasswordForm />
      <DeleteAccountForm />
    </main>
  );
}
