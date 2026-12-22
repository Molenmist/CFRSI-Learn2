import Image from "next/image";
import { LoginForm } from "@/components/auth/login-form";
import { admissionRequired, portalLoginUrl } from "@/lib/portal/config";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; callbackUrl?: string }>;
}) {
  const { verified, callbackUrl } = await searchParams;

  return (
    <div className="mx-auto max-w-md space-y-5">
      <Image src="/images/cfrsi-wordmark.jpg" alt="Centre for Future Ready Skilling and Innovation (CFRSI)" width={1450} height={220} priority className="h-auto w-full" />
      <div>
        <h1 className="text-2xl font-bold">{admissionRequired() ? "Staff sign-in" : "Sign in"}</h1>
        {admissionRequired() ? (
          <p className="mt-1 text-sm text-slate-500">For CFRSI staff. <strong>Students:</strong> sign in at the <a href={portalLoginUrl()} className="font-semibold text-brand hover:underline">CFRSI portal</a>.</p>
        ) : (
          <p className="mt-1 text-sm text-slate-500">Sign in to continue learning and keep your progress.</p>
        )}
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
