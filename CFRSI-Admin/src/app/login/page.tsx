import Image from "next/image";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  const { callbackUrl, error } = await searchParams;
  const learnUrl = (process.env.LEARN_URL || "http://localhost:3000").replace(/\/+$/, "");
  return (
    <div className="mx-auto max-w-md space-y-5 p-5 pt-10">
      <Image src="/images/cfrsi-wordmark.jpg" alt="Centre for Future Ready Skilling and Innovation (CFRSI)" width={1450} height={220} priority className="h-auto w-full" />
      <div>
        <h1 className="text-2xl font-bold">Admin sign-in</h1>
        <p className="mt-1 text-sm text-slate-500">For CFRSI administrators, moderators, content managers and instructors. Learners sign in on <a href={learnUrl} className="font-semibold text-brand hover:underline">CFRSI Learn</a>.</p>
      </div>
      {error === "staff-only" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">That account is not a staff account. Sign in with a staff account.</p>}
      <LoginForm callbackUrl={callbackUrl ?? "/"} />
    </div>
  );
}
