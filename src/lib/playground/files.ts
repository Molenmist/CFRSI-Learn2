export type PlaygroundLanguage = "javascript" | "python" | "sql" | "web";
export const PLAYGROUND_LANGUAGES: PlaygroundLanguage[] = ["javascript", "python", "sql", "web"];

export interface PlaygroundFile {
  name: string;
  content: string;
}

/** Flat names only. No slashes, no leading dot, no "..", at most 40 characters. Matches the judge's rule. */
export const FILE_NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$/;
export const MAX_FILES = 8;
export const MAX_TOTAL_BYTES = 64 * 1024;
export const MAX_STDIN_BYTES = 64 * 1024;

export function isValidFileName(name: string): boolean {
  return FILE_NAME_RE.test(name) && !name.includes("..");
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

export function totalBytes(files: PlaygroundFile[]): number {
  return files.reduce((n, f) => n + byteLength(f.content), 0);
}

/** Returns a message describing the first problem, or null when the project is acceptable. */
export function validateProject(files: PlaygroundFile[], language: PlaygroundLanguage): string | null {
  if (files.length < 1) return "A project needs at least one file.";
  if (files.length > MAX_FILES) return `A project can have at most ${MAX_FILES} files.`;
  const seen = new Set<string>();
  for (const f of files) {
    if (!isValidFileName(f.name)) return `"${f.name}" is not a valid file name. Use letters, digits, dot, dash and underscore only.`;
    if (seen.has(f.name)) return `Two files are called "${f.name}".`;
    seen.add(f.name);
  }
  if (totalBytes(files) > MAX_TOTAL_BYTES) return "The project is larger than 64 KB.";
  const ext = EXTENSION[language];
  if (language !== "web" && !files.some((f) => f.name.endsWith(ext))) return `A ${language} project needs a ${ext} file.`;
  return null;
}

export const EXTENSION: Record<PlaygroundLanguage, string> = { javascript: ".js", python: ".py", sql: ".sql", web: ".html" };

export function defaultFiles(language: PlaygroundLanguage): PlaygroundFile[] {
  switch (language) {
    case "javascript":
      return [{ name: "main.js", content: "// Reads all of standard input, then prints a greeting.\nconst input = require('fs').readFileSync(0, 'utf8').trim();\nconsole.log(`Hello, ${input || 'world'}!`);\n" }];
    case "python":
      return [{ name: "main.py", content: "# Reads one line from standard input, then prints a greeting.\nname = input().strip() or 'world'\nprint(f'Hello, {name}!')\n" }];
    case "sql":
      return [
        { name: "setup.sql", content: "CREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT, level TEXT);\nINSERT INTO courses (title, level) VALUES ('HTML', 'Beginner'), ('SQL', 'Beginner'), ('Algorithms', 'Intermediate');\n" },
        { name: "query.sql", content: "SELECT level, COUNT(*) AS courses\nFROM courses\nGROUP BY level\nORDER BY level;\n" },
      ];
    case "web":
      return [
        { name: "index.html", content: '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>Preview</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1 id="title">Hello, web!</h1>\n  <button id="btn">Click me</button>\n  <script src="script.js"></script>\n</body>\n</html>\n' },
        { name: "style.css", content: "body { font-family: system-ui, sans-serif; margin: 2rem; }\nh1 { color: #1679bb; }\n" },
        { name: "script.js", content: "document.getElementById('btn').addEventListener('click', () => {\n  console.log('Button clicked');\n  document.getElementById('title').textContent = 'Clicked!';\n});\n" },
      ];
  }
}

/**
 * Which file the judge should run. SQL is special: setup.sql becomes the setup script and query.sql the query.
 * For SQL the request carries query.sql as `source` and setup.sql as `stdin`.
 */
export function entryFor(language: Exclude<PlaygroundLanguage, "web">, files: PlaygroundFile[], preferred?: string): string | null {
  if (preferred && files.some((f) => f.name === preferred)) return preferred;
  const ext = EXTENSION[language];
  const main = files.find((f) => f.name === `main${ext}`);
  return (main ?? files.find((f) => f.name.endsWith(ext)))?.name ?? null;
}
