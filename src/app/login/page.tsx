import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; callbackUrl?: string }>;
}) {
  const { verified, callbackUrl } = await searchParams;

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Log in</h1>
        <p className="mt-1 text-sm text-slate-500">Continue your learning. Your account is free.</p>
      </div>
      {verified === "1" && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          Email verified. You can log in now.
        </p>
      )}
      {verified === "invalid" && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          That verification link is invalid or has expired. Register again to get a new link.
        </p>
      )}
      <LoginForm callbackUrl={callbackUrl} />
    </div>
  );
}
