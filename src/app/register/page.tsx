import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { localRegistrationAllowed, portalRegisterUrl } from "@/lib/portal/config";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  // Admission happens on the CFRSI portal. Learn only opens for admitted students.
  if (!localRegistrationAllowed()) redirect(portalRegisterUrl());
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
