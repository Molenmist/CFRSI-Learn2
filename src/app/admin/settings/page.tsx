import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/admin/service";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const me = await pagePermission("settings.view");
  const s = await getSettings();
  const phrases = Array.isArray(s.blockedPhrases) ? (s.blockedPhrases as string[]).join(", ") : "";
  const editable = can(me.role, "settings.manage");
  return (
    <div className="max-w-2xl space-y-5">
      <Link href="/admin" className="text-xs font-bold text-[#176b54]">← Administration</Link><h1 className="text-2xl font-bold">Platform settings</h1>
      {!editable && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Only a super administrator can change these. You can view them.</p>}
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-bold">Blocked phrases</h2><p className="text-xs text-slate-500">Community posts containing any of these phrases are rejected. Comma separated.</p>
        {editable ? <FormPost url="/api/admin/settings" method="PUT" extra={{ key: "blockedPhrases" }} submitLabel="Save" successMessage="Saved." fields={[{ name: "value", label: "Phrases", type: "tags", defaultValue: phrases }]} /> : <p className="text-sm">{phrases || "None"}</p>}</section>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-bold">Site notice</h2>
        {editable ? <FormPost url="/api/admin/settings" method="PUT" extra={{ key: "siteNotice" }} submitLabel="Save" successMessage="Saved." fields={[{ name: "value", label: "Notice text", type: "text", max: 300, defaultValue: typeof s.siteNotice === "string" ? s.siteNotice : "" }]} /> : <p className="text-sm">{typeof s.siteNotice === "string" && s.siteNotice ? s.siteNotice : "None"}</p>}</section>
    </div>
  );
}
