import Link from "next/link";
import { ResetPasswordForm } from "@/components/account/reset-password-form";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p className="text-sm text-slate-600">This link is missing its token. <Link href="/forgot-password" className="font-semibold text-[#176b54]">Request a new one</Link>.</p>
      )}
    </main>
  );
}
