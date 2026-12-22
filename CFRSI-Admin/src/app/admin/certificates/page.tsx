import { learnUrl } from "@/lib/learn-url";
import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { listCertificates } from "@/lib/admin/service";
import { ActionButton } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function AdminCertificates({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await pagePermission("certificates.manage");
  const page = Math.min(
    Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1),
    1000,
  );
  const r = await listCertificates(page);
  return (
    <div className="space-y-5">
      <Link href="/admin" className="text-xs font-bold text-brand">
        ← Administration
      </Link>
      <h1 className="text-2xl font-bold">Certificates ({r.total})</h1>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Recipient</th>
              <th className="p-3">Title</th>
              <th className="p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {r.items.map((c) => (
              <tr key={c.publicId} className="border-t border-slate-100">
                <td className="p-3 font-mono text-xs">
                  <a href={`${learnUrl()}/verify/${c.publicId}`}>
                    {c.publicId}
                  </a>
                </td>
                <td className="p-3">{c.recipientName}</td>
                <td className="p-3">{c.title}</td>
                <td className="p-3 text-xs">{c.status.toLowerCase()}</td>
                <td className="p-3">
                  <ActionButton
                    url={`/api/admin/certificates/${c.publicId}`}
                    body={{ revoke: c.status === "ISSUED" }}
                    label={c.status === "ISSUED" ? "Revoke" : "Restore"}
                    tone={c.status === "ISSUED" ? "danger" : "plain"}
                    confirm={
                      c.status === "ISSUED"
                        ? "Revoke this certificate? Its verification page will show it as invalid."
                        : undefined
                    }
                  />
                </td>
              </tr>
            ))}
            {r.items.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  No certificates issued yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
