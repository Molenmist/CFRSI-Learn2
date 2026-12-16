import { getSessionUser } from "@/lib/session";
import { getOwnProject, listProjects } from "@/lib/playground/service";
import { defaultFiles } from "@/lib/playground/files";
import { PlaygroundApp, type InitialProject } from "@/components/playground/playground-app";
import { ServiceError } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ project?: string; lang?: string }> }) {
  const { project, lang } = await searchParams;
  const user = await getSessionUser();
  const list = user ? await listProjects(user.id) : [];
  let initial: InitialProject = { id: null, title: "Untitled project", language: "javascript", files: defaultFiles("javascript"), stdin: "", shareId: null };
  let loadError: string | null = null;

  if (project && user) {
    try {
      const p = await getOwnProject(user.id, project);
      initial = { id: p.id, title: p.title, language: p.language, files: p.files, stdin: p.stdin, shareId: p.shareId };
    } catch (e) {
      if (e instanceof ServiceError) loadError = "That project was not found.";
      else throw e;
    }
  } else if (lang === "python" || lang === "sql" || lang === "web") {
    initial = { ...initial, language: lang, files: defaultFiles(lang) };
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Playground</h1>
        <p className="mt-1 text-sm text-slate-500">Write and run JavaScript, Python and SQL in an isolated sandbox, or build a web page with a live preview.</p>
      </header>
      {loadError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
      <PlaygroundApp key={initial.id ?? "new"} initial={initial} projects={list.map((p) => ({ id: p.id, title: p.title, language: p.language, updatedAt: p.updatedAt.toISOString() }))} loggedIn={!!user} />
    </div>
  );
}
