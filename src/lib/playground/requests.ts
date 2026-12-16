import type { ExecutionRequest } from "@/lib/judge/types";
import { entryFor, type PlaygroundFile } from "@/lib/playground/files";

export const RUN_TIME_LIMIT_MS = 5000;
export const RUN_MEMORY_LIMIT_MB = 128;

/** Pure: builds the judge request for a playground run, or null when there is no file to run. */
export function buildRunRequest(language: "javascript" | "python" | "sql", files: PlaygroundFile[], stdin: string, preferredEntry?: string): ExecutionRequest | null {
  if (language === "sql") {
    // setup.sql (schema and data) travels as stdin; query.sql is the learner's query.
    const setup = files.find((f) => f.name === "setup.sql")?.content ?? "";
    const queryFile = files.find((f) => f.name === "query.sql") ?? files.find((f) => f.name.endsWith(".sql") && f.name !== "setup.sql") ?? files[0];
    if (!queryFile) return null;
    return { language, source: queryFile.content, stdin: setup, timeLimitMs: RUN_TIME_LIMIT_MS, memoryLimitMb: RUN_MEMORY_LIMIT_MB };
  }
  const entry = entryFor(language, files, preferredEntry);
  if (!entry) return null;
  const source = files.find((f) => f.name === entry)?.content ?? "";
  return { language, source, stdin, files, entry, timeLimitMs: RUN_TIME_LIMIT_MS, memoryLimitMb: RUN_MEMORY_LIMIT_MB };
}
