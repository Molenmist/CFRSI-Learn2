"use client";
import { useState } from "react";
import { profileSchema } from "@/lib/validation/profile";
import { Field, Status, sendJson, inputClass, buttonClass } from "./fields";

type Initial = { name: string; username: string; bio: string; skills: string[]; profileVisibility: "PUBLIC" | "PRIVATE" };

export function ProfileForm({ initial }: { initial: Initial }) {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setOk(null);
    const f = new FormData(e.currentTarget);
    const skills = String(f.get("skills") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const parsed = profileSchema.safeParse({
      name: f.get("name"),
      username: String(f.get("username") ?? "").trim() || null,
      bio: String(f.get("bio") ?? "").trim() || null,
      skills,
      profileVisibility: f.get("profileVisibility"),
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setPending(true);
    const r = await sendJson("/api/account/profile", "PUT", parsed.data);
    setPending(false);
    if (!r.ok) return setError(r.message);
    setOk("Profile saved.");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <Field id="name" label="Display name"><input id="name" name="name" defaultValue={initial.name} maxLength={80} required className={inputClass} /></Field>
      <Field id="username" label="Username (lowercase letters, numbers, underscores)"><input id="username" name="username" defaultValue={initial.username} maxLength={30} className={inputClass} /></Field>
      <Field id="bio" label="Bio"><textarea id="bio" name="bio" defaultValue={initial.bio} maxLength={500} rows={3} className={inputClass} /></Field>
      <Field id="skills" label="Skills (comma separated, up to 20)"><input id="skills" name="skills" defaultValue={initial.skills.join(", ")} className={inputClass} /></Field>
      <Field id="profileVisibility" label="Profile visibility">
        <select id="profileVisibility" name="profileVisibility" defaultValue={initial.profileVisibility} className={inputClass}>
          <option value="PRIVATE">Private - only me</option>
          <option value="PUBLIC">Public - anyone with the link</option>
        </select>
      </Field>
      <Status error={error} ok={ok} />
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Saving..." : "Save profile"}</button>
    </form>
  );
}
