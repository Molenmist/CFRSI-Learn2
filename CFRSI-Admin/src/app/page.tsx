import { redirect } from "next/navigation";
import { pageUser } from "@/lib/page-auth";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** Sends each kind of staff member to the area they may open. */
export default async function Home({ searchParams }: { searchParams: Promise<{ forbidden?: string }> }) {
  const { forbidden } = await searchParams;
  const user = await pageUser();
  if (can(user.role, "admin.access")) redirect("/admin");
  if (can(user.role, "instructor.courses")) redirect("/instructor");
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold">No admin access</h1>
      <p className="text-sm text-slate-600">{forbidden ? "You do not have permission to open that page. " : ""}Your role does not include any admin or instructor area. Ask a CFRSI administrator to change your role.</p>
    </div>
  );
}
