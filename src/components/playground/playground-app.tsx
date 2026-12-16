"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  EXTENSION, MAX_FILES, defaultFiles, entryFor, isValidFileName, validateProject,
  type PlaygroundFile, type PlaygroundLanguage,
} from "@/lib/playground/files";
import { buildPreviewDoc, PREVIEW_MESSAGE_SOURCE } from "@/lib/playground/preview";
import { createZip } from "@/lib/playground/zip";

// Monaco is loaded in the browser only. @monaco-editor/react fetches the editor from a CDN by default.
// See README (Phase 3) for how to self-host it.
const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false, loading: () => <div className="p-4 text-sm text-slate-400">Loading editor...</div> });

interface RunResult { status: string; stdout: string; stderr: string; exitCode: number | null; runtimeMs: number; memoryKb: number }
export interface ProjectSummary { id: string; title: string; language: string; updatedAt: string }
export interface InitialProject { id: string | null; title: string; language: PlaygroundLanguage; files: PlaygroundFile[]; stdin: string; shareId: string | null }

const LANG_LABEL: Record<PlaygroundLanguage, string> = { javascript: "JavaScript (Node)", python: "Python", sql: "SQL (SQLite)", web: "HTML / CSS / JS (live preview)" };
const STATUS_TEXT: Record<string, string> = {
  OK: "Finished", COMPILE_ERROR: "Compile error", RUNTIME_ERROR: "Runtime error", TIME_LIMIT: "Time limit exceeded (5 s)",
  MEMORY_LIMIT: "Memory limit exceeded (128 MB)", INTERNAL_ERROR: "The judge had a problem. Try again.",
};

function monacoLanguage(fileName: string): string {
  if (fileName.endsWith(".js")) return "javascript";
  if (fileName.endsWith(".py")) return "python";
  if (fileName.endsWith(".sql")) return "sql";
  if (fileName.endsWith(".html")) return "html";
  if (fileName.endsWith(".css")) return "css";
  if (fileName.endsWith(".json")) return "json";
  return "plaintext";
}

function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PlaygroundApp(props: { initial: InitialProject; projects: ProjectSummary[]; loggedIn: boolean; sharedNotice?: boolean }) {
  const router = useRouter();
  const { initial, projects, loggedIn } = props;
  const [language, setLanguage] = useState<PlaygroundLanguage>(initial.language);
  const [files, setFiles] = useState<PlaygroundFile[]>(initial.files);
  const [active, setActive] = useState(initial.files[0]?.name ?? "");
  const [stdin, setStdin] = useState(initial.stdin);
  const [title, setTitle] = useState(initial.title);
  const [projectId, setProjectId] = useState<string | null>(initial.id);
  const [shareId, setShareId] = useState<string | null>(initial.shareId);
  const [busy, setBusy] = useState<null | "run" | "save" | "share">(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<string | null>(null);
  const [consoleLines, setConsoleLines] = useState<{ level: string; text: string }[]>([]);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const editorRef = useRef<{ getAction: (id: string) => { run: () => void } | null } | null>(null);
  const runRef = useRef<() => void>(() => {});

  const activeFile = files.find((f) => f.name === active) ?? files[0];
  const isWeb = language === "web";

  // Console output from the sandboxed preview arrives by postMessage. Only messages from our own iframe count.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      const d = e.data as { source?: string; level?: string; text?: string } | null;
      if (!d || d.source !== PREVIEW_MESSAGE_SOURCE || typeof d.text !== "string") return;
      setConsoleLines((l) => [...l.slice(-199), { level: String(d.level ?? "log"), text: d.text!.slice(0, 2000) }]);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const setContent = (content: string) => setFiles((fs) => fs.map((f) => (f.name === activeFile?.name ? { ...f, content } : f)));

  const run = useCallback(async () => {
    setError(null);
    setNotice(null);
    const problem = validateProject(files, language);
    if (problem) { setError(problem); return; }
    if (language === "web") {
      setConsoleLines([]);
      setPreviewDoc(buildPreviewDoc(files));
      return;
    }
    if (!loggedIn) { router.push("/login"); return; }
    setBusy("run");
    setResult(null);
    const res = await fetch("/api/playground/run", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, files, entry: entryFor(language, files, activeFile?.name.endsWith(EXTENSION[language]) ? activeFile.name : undefined) ?? undefined, stdin }),
    });
    setBusy(null);
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error?.message ?? "Could not run the code."); return; }
    setResult(body.data as RunResult);
  }, [files, language, loggedIn, router, stdin, activeFile]);
  runRef.current = () => void run();

  async function save() {
    if (!loggedIn) { router.push("/login"); return; }
    setBusy("save");
    setError(null);
    const payload = { title: title.trim() || "Untitled project", language, files, stdin };
    const res = await fetch(projectId ? `/api/playground/projects/${projectId}` : "/api/playground/projects", { method: projectId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setBusy(null);
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error?.message ?? "Could not save."); return; }
    setProjectId(body.data.id);
    setNotice("Saved.");
    if (!projectId) router.replace(`/playground?project=${body.data.id}`);
    router.refresh();
  }

  async function toggleShare(enabled: boolean) {
    if (!projectId) { setError("Save the project first, then share it."); return; }
    setBusy("share");
    const res = await fetch(`/api/playground/projects/${projectId}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }) });
    setBusy(null);
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error?.message ?? "Could not change sharing."); return; }
    setShareId(body.data.shareId);
  }

  function changeLanguage(next: PlaygroundLanguage) {
    const dirty = JSON.stringify(files) !== JSON.stringify(defaultFiles(language));
    if (dirty && !window.confirm("Switching language replaces the files with a starter project. Continue?")) return;
    const fs = defaultFiles(next);
    setLanguage(next); setFiles(fs); setActive(fs[0].name); setResult(null); setPreviewDoc(null); setConsoleLines([]); setProjectId(null); setShareId(null);
  }

  function addFile() {
    const name = (newName ?? "").trim();
    if (!isValidFileName(name)) { setError("File names may use letters, digits, dot, dash and underscore (max 40 characters)."); return; }
    if (files.some((f) => f.name === name)) { setError("A file with that name already exists."); return; }
    if (files.length >= MAX_FILES) { setError(`A project can have at most ${MAX_FILES} files.`); return; }
    setFiles([...files, { name, content: "" }]); setActive(name); setNewName(null); setError(null);
  }
  function renameFile() {
    const name = (renaming ?? "").trim();
    if (!activeFile) return;
    if (!isValidFileName(name)) { setError("That is not a valid file name."); return; }
    if (name !== activeFile.name && files.some((f) => f.name === name)) { setError("A file with that name already exists."); return; }
    setFiles(files.map((f) => (f.name === activeFile.name ? { ...f, name } : f))); setActive(name); setRenaming(null); setError(null);
  }
  function removeFile() {
    if (!activeFile || files.length <= 1) { setError("A project needs at least one file."); return; }
    if (!window.confirm(`Delete ${activeFile.name}?`)) return;
    const rest = files.filter((f) => f.name !== activeFile.name);
    setFiles(rest); setActive(rest[0].name);
  }
  function downloadProject() {
    if (files.length === 1) {
      download(files[0].name, files[0].content, "text/plain");
      return;
    }

    const zipBytes = createZip(files);
    const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
    new Uint8Array(zipBuffer).set(zipBytes);

    download(
      `${(title || "project").replace(/[^A-Za-z0-9_-]+/g, "-")}.zip`,
      zipBuffer,
      "application/zip"
    );
  }

  const shareUrl = useMemo(() => (shareId && typeof window !== "undefined" ? `${window.location.origin}/playground/shared/${shareId}` : null), [shareId]);

  return (
    <div className="space-y-4">
      {props.sharedNotice && <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">You are viewing a shared project. Changes here are a private copy until you save.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <input aria-label="Project title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 p-2 text-sm font-semibold" />
        <label className="text-sm">
          <span className="sr-only">Language</span>
          <select value={language} onChange={(e) => changeLanguage(e.target.value as PlaygroundLanguage)} className="rounded-lg border border-slate-300 p-2 text-sm">
            {(Object.keys(LANG_LABEL) as PlaygroundLanguage[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => void run()} disabled={busy === "run"} className="rounded-xl bg-[#176b54] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy === "run" ? "Running..." : isWeb ? "Update preview" : "Run"}</button>
        <button type="button" onClick={() => editorRef.current?.getAction("editor.action.formatDocument")?.run()} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold">Format</button>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Project files">
        {files.map((f) => (
          <button key={f.name} role="tab" aria-selected={f.name === activeFile?.name} type="button" onClick={() => setActive(f.name)}
            className={`rounded-t-lg border px-3 py-1.5 text-xs font-semibold ${f.name === activeFile?.name ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300 bg-white text-slate-600"}`}>{f.name}</button>
        ))}
        {newName === null ? (
          <button type="button" onClick={() => setNewName("")} disabled={files.length >= MAX_FILES} className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs text-slate-600 disabled:opacity-40">+ File</button>
        ) : (
          <span className="flex gap-1"><input autoFocus aria-label="New file name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addFile()} placeholder={`name${EXTENSION[language]}`} className="w-36 rounded border border-slate-300 p-1 text-xs" /><button type="button" onClick={addFile} className="text-xs font-semibold text-[#176b54]">Add</button><button type="button" onClick={() => setNewName(null)} className="text-xs text-slate-500">Cancel</button></span>
        )}
        {renaming === null ? (
          <>
            <button type="button" onClick={() => setRenaming(activeFile?.name ?? "")} className="text-xs text-slate-600 underline">Rename</button>
            <button type="button" onClick={removeFile} className="text-xs text-red-700 underline">Delete</button>
          </>
        ) : (
          <span className="flex gap-1"><input autoFocus aria-label="Rename file" value={renaming} onChange={(e) => setRenaming(e.target.value)} onKeyDown={(e) => e.key === "Enter" && renameFile()} className="w-36 rounded border border-slate-300 p-1 text-xs" /><button type="button" onClick={renameFile} className="text-xs font-semibold text-[#176b54]">Save name</button><button type="button" onClick={() => setRenaming(null)} className="text-xs text-slate-500">Cancel</button></span>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-300">
        <Editor
          height="420px"
          path={activeFile?.name}
          language={monacoLanguage(activeFile?.name ?? "")}
          value={activeFile?.content ?? ""}
          theme="vs-dark"
          onChange={(v) => setContent(v ?? "")}
          onMount={(editor, monaco) => {
            editorRef.current = editor as unknown as typeof editorRef.current;
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
          }}
          options={{ minimap: { enabled: false }, automaticLayout: true, tabSize: 2, fontSize: 14, scrollBeyondLastLine: false, formatOnPaste: true, quickSuggestions: true, suggestOnTriggerCharacters: true, wordBasedSuggestions: "currentDocument" }}
        />
      </div>
      <p className="text-xs text-slate-500">Syntax highlighting and autocomplete are built in. Format works for JavaScript, HTML, CSS and JSON; Monaco has no Python or SQL formatter. Ctrl/Cmd + Enter runs.</p>

      {!isWeb && language !== "sql" && (
        <label className="block text-sm"><span className="font-semibold">Custom input (stdin)</span>
          <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} rows={3} maxLength={65536} className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-mono text-sm" />
        </label>
      )}
      {language === "sql" && <p className="text-xs text-slate-500">SQL runs on a fresh in-memory SQLite database. <code>setup.sql</code> builds the data and <code>query.sql</code> is the query. The result of the last SELECT is printed with a header row.</p>}

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-[#176b54]">{notice}</p>}

      {isWeb ? (
        <section aria-label="Live preview" className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-semibold">Preview</p>
            {previewDoc ? <iframe ref={iframeRef} title="Live preview" sandbox="allow-scripts" srcDoc={previewDoc} className="h-72 w-full rounded-xl border border-slate-300 bg-white" /> : <p className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500">Press &ldquo;Update preview&rdquo; to run your page. It runs in your browser inside a sandbox with no network access.</p>}
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold">Console</p>
            <pre className="h-72 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">{consoleLines.length === 0 ? "No console output yet." : consoleLines.map((l, i) => <span key={i} className={l.level === "error" ? "text-red-300" : l.level === "warn" ? "text-amber-300" : ""}>{l.text + "\n"}</span>)}</pre>
          </div>
        </section>
      ) : (
        <section aria-label="Output" className="space-y-2">
          <p className="text-sm font-semibold">Output</p>
          {!result ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">{busy === "run" ? "Running in the sandbox..." : "Run your code to see its output here."}</p> : (
            <div className="space-y-2">
              <p className={`text-sm font-semibold ${result.status === "OK" ? "text-[#176b54]" : "text-red-700"}`}>{STATUS_TEXT[result.status] ?? result.status} <span className="font-normal text-slate-500">· {result.runtimeMs} ms · {Math.round(result.memoryKb / 1024)} MB</span></p>
              {result.stdout && <pre className="max-h-72 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">{result.stdout}</pre>}
              {result.stderr && <pre role="alert" className="max-h-60 overflow-auto rounded-xl bg-red-50 p-3 text-xs text-red-800">{result.stderr}</pre>}
              {!result.stdout && !result.stderr && result.status === "OK" && <p className="text-xs text-slate-500">The program finished without printing anything.</p>}
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
        <button type="button" onClick={() => void save()} disabled={busy === "save"} className="rounded-xl bg-[#176b54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy === "save" ? "Saving..." : projectId ? "Save" : "Save project"}</button>
        <button type="button" onClick={downloadProject} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Download {files.length > 1 ? ".zip" : "file"}</button>
        {projectId && (shareId ? <button type="button" onClick={() => void toggleShare(false)} disabled={busy === "share"} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Stop sharing</button> : <button type="button" onClick={() => void toggleShare(true)} disabled={busy === "share"} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">Create share link</button>)}
        {loggedIn && projects.length > 0 && (
          <label className="text-sm">Open <select value={projectId ?? ""} onChange={(e) => e.target.value && router.push(`/playground?project=${e.target.value}`)} className="ml-1 rounded-lg border border-slate-300 p-2 text-sm"><option value="">saved project...</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.language})</option>)}</select></label>
        )}
      </div>
      {shareUrl && (
        <p className="text-xs text-slate-600">Anyone with this link can view and copy the project (read-only): <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" className="ml-1 w-full max-w-md rounded border border-slate-300 p-1" /></p>
      )}
      {!loggedIn && <p className="text-xs text-slate-500">Log in to run server-side languages, save projects and share links. The HTML/CSS/JS preview works without logging in.</p>}
    </div>
  );
}
