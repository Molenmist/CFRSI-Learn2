import Link from "next/link";
import { verifyCertificate } from "@/lib/certificates/service";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await verifyCertificate(id);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Certificate verification</h1>
      {!c ? <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">No certificate matches that ID. Check the ID and try again.</p>
        : c.status === "REVOKED" ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"><p className="font-bold">This certificate has been revoked.</p><p className="mt-1">ID {c.publicId} (issued {c.issuedAt.toISOString().slice(0, 10)}) is no longer valid.</p></div>
        : <div className="space-y-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-6"><p className="text-xs font-bold tracking-widest text-[#176b54]">✓ VALID CFRSI LEARN CERTIFICATE</p><p className="text-sm">Awarded to</p><p className="text-2xl font-bold">{c.recipientName}</p><p className="text-sm">{c.kind === "COURSE" ? "for completing the course" : "for demonstrating the skill"}</p><p className="text-lg font-semibold">{c.title}</p><p className="text-xs text-slate-600">Issued {c.issuedAt.toISOString().slice(0, 10)} · ID {c.publicId}</p>
          <p className="border-t border-emerald-200 pt-3 text-xs text-slate-600">Issued by CFRSI Learn, Center for Future Ready Skilling and Innovation (Dr. Reddy’s Foundation), a free learning platform. This is not an accredited qualification.</p><a href={`/api/certificates/${c.publicId}/pdf`} className="text-sm font-semibold text-[#176b54]">Download PDF</a></div>}
      <Link href="/verify" className="text-sm font-semibold text-[#176b54]">Verify another</Link>
    </div>
  );
}
