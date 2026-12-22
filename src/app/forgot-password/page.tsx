import { ForgotPasswordForm } from "@/components/account/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Forgot your password?</h1>
      <p className="text-sm text-slate-600">Enter your email and we will send a link that works once, for one hour.</p>
      <ForgotPasswordForm />
    </main>
  );
}
