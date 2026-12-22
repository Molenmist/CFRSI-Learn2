import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getSharedProject } from "@/lib/playground/service";
import { listProjects } from "@/lib/playground/service";
import { shareIdParam } from "@/lib/validation/playground";
import { PlaygroundApp } from "@/components/playground/playground-app";

export const dynamic = "force-dynamic";

export default async function SharedProjectPage({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  if (!shareIdParam.safeParse(shareId).success) notFound();
  const project = await getSharedProject(shareId);
  if (!project) notFound();
  const user = await getSessionUser();
  const list = user ? await listProjects(user.id) : [];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Shared project</h1>
      {/* id is null: edits and saves create the viewer's own copy and never touch the original. */}
      <PlaygroundApp initial={{ id: null, title: `${project.title} (copy)`, language: project.language, files: project.files, stdin: project.stdin, shareId: null }} projects={list.map((p) => ({ id: p.id, title: p.title, language: p.language, updatedAt: p.updatedAt.toISOString() }))} loggedIn={!!user} sharedNotice />
    </div>
  );
}
