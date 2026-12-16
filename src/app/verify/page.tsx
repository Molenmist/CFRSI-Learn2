import { redirect } from "next/navigation";
import { isValidPublicId, normalizePublicId } from "@/lib/certificates/id";

export default async function VerifyIndex({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const id = normalizePublicId((await searchParams).id ?? "");
  if (id && isValidPublicId(id)) redirect(`/verify/${id}`);
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Verify a certificate</h1>
      <form className="space-y-3" action="/verify"><label className="block text-sm font-semibold">Certificate ID<input name="id" defaultValue={id} placeholder="LW-XXXX-XXXX-XXXX" className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm" /></label>
        {id && <p role="alert" className="text-sm text-red-700">That is not a valid certificate ID. It looks like LW-XXXX-XXXX-XXXX.</p>}
        <button className="rounded-xl bg-[#176b54] px-5 py-2 text-sm font-semibold text-white">Verify</button></form>
    </div>
  );
}
