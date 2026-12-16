// Contract between the web app and the (Phase 3) judge service. See docs/JUDGE_PROTOCOL.md.

export const SUPPORTED_LANGUAGES = ["javascript", "python", "sql"] as const;
export type JudgeLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function isSupportedLanguage(value: string): value is JudgeLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export type SubmissionVerdict =
  | "ACCEPTED"
  | "WRONG_ANSWER"
  | "COMPILATION_ERROR"
  | "RUNTIME_ERROR"
  | "TIME_LIMIT_EXCEEDED"
  | "MEMORY_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR";

export type TestVerdict = SubmissionVerdict | "NOT_RUN";

export interface ProjectFile {
  name: string;
  content: string;
}

export interface ExecutionRequest {
  language: JudgeLanguage;
  /** For SQL this is the learner's query and `stdin` carries the setup script (schema and data). */
  source: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  /** Multi-file projects (playground). `entry` names the file to run. */
  files?: ProjectFile[];
  entry?: string;
}

export interface ExecutionResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  memoryExceeded: boolean;
  compileError: boolean;
  /** Set when the judge itself failed (not the user's program). */
  internalError: boolean;
  runtimeMs: number;
  memoryKb: number;
}

/** Implemented by the Phase 3 HTTP client. Tests use an in-memory fake. */
export interface ExecutionBackend {
  execute(request: ExecutionRequest): Promise<ExecutionResult>;
}

export interface TestToRun {
  index: number;
  isPublic: boolean;
  input: string;
  expected: string;
}

/** Safe to send to the browser. `detail` exists only for public tests. */
export interface ClientTestResult {
  index: number;
  isPublic: boolean;
  status: TestVerdict;
  runtimeMs: number;
  memoryKb: number;
  detail?: { input: string; expected: string; actual: string; stderr: string };
}

export interface JudgeOutcome {
  status: SubmissionVerdict;
  passedTests: number;
  totalTests: number;
  runtimeMs: number;
  memoryKb: number;
  compileMessage: string | null;
  tests: ClientTestResult[];
}
