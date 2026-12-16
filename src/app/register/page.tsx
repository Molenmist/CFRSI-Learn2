import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Create your free account</h1>
        <p className="mt-1 text-sm text-slate-500">No payment details. Verify your email to start learning.</p>
      </div>
      <RegisterForm />
    </div>
  );
}
