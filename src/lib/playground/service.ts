import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { getJudgeBackend } from "@/lib/judge/client";
import type { PlaygroundFile, PlaygroundLanguage } from "@/lib/playground/files";
import { buildRunRequest } from "@/lib/playground/requests";
import { playgroundStatus } from "@/lib/playground/status";

const MAX_PROJECTS = 50;

export async function runPlayground(input: { language: "javascript" | "python" | "sql"; files: PlaygroundFile[]; entry?: string; stdin: string }) {
  const backend = getJudgeBackend();
  if (!backend) {
    throw new ServiceError(503, "JUDGE_UNAVAILABLE", "Code execution is not configured on this server. Start the judge service and set JUDGE_URL and JUDGE_TOKEN (see the Phase 3 section of the README).");
  }
  const request = buildRunRequest(input.language, input.files, input.stdin, input.entry);
  if (!request) throw new ServiceError(400, "NO_ENTRY", "No file to run.");
  const result = await backend.execute(request);
  return {
    status: playgroundStatus(result),
    stdout: result.stdout,
    stderr: result.stderr,
    exitCode: result.exitCode,
    runtimeMs: result.runtimeMs,
    memoryKb: result.memoryKb,
  };
}

function parseFiles(v: unknown): PlaygroundFile[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((f) => (f && typeof f === "object" && typeof (f as PlaygroundFile).name === "string" && typeof (f as PlaygroundFile).content === "string" ? [{ name: (f as PlaygroundFile).name, content: (f as PlaygroundFile).content }] : []));
}

export interface ProjectView {
  id: string;
  title: string;
  language: PlaygroundLanguage;
  files: PlaygroundFile[];
  stdin: string;
  shareId: string | null;
  updatedAt: Date;
}

const toView = (p: { id: string; title: string; language: string; files: unknown; stdin: string; shareId: string | null; updatedAt: Date }): ProjectView => ({
  id: p.id, title: p.title, language: p.language as PlaygroundLanguage, files: parseFiles(p.files), stdin: p.stdin, shareId: p.shareId, updatedAt: p.updatedAt,
});

export async function listProjects(userId: string) {
  return prisma.playgroundProject.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: MAX_PROJECTS, select: { id: true, title: true, language: true, updatedAt: true, shareId: true } });
}

export async function getOwnProject(userId: string, id: string): Promise<ProjectView> {
  const p = await prisma.playgroundProject.findUnique({ where: { id } });
  if (!p || p.userId !== userId) throw new ServiceError(404, "NOT_FOUND", "Project not found.");
  return toView(p);
}

export async function createProject(userId: string, data: { title: string; language: PlaygroundLanguage; files: PlaygroundFile[]; stdin: string }) {
  if ((await prisma.playgroundProject.count({ where: { userId } })) >= MAX_PROJECTS) {
    throw new ServiceError(409, "PROJECT_LIMIT", `You can keep up to ${MAX_PROJECTS} projects. Delete one first.`);
  }
  const p = await prisma.playgroundProject.create({ data: { userId, title: data.title, language: data.language, files: data.files as unknown as Prisma.InputJsonValue, stdin: data.stdin } });
  return toView(p);
}

export async function updateProject(userId: string, id: string, data: { title: string; language: PlaygroundLanguage; files: PlaygroundFile[]; stdin: string }) {
  await getOwnProject(userId, id);
  const p = await prisma.playgroundProject.update({ where: { id }, data: { title: data.title, language: data.language, files: data.files as unknown as Prisma.InputJsonValue, stdin: data.stdin } });
  return toView(p);
}

export async function deleteProject(userId: string, id: string) {
  await getOwnProject(userId, id);
  await prisma.playgroundProject.delete({ where: { id } });
}

/** Sharing creates an unguessable token (96 bits). Turning it off deletes the token, so old links stop working. */
export async function setSharing(userId: string, id: string, enabled: boolean) {
  const own = await getOwnProject(userId, id);
  const shareId = enabled ? own.shareId ?? randomBytes(12).toString("base64url") : null;
  await prisma.playgroundProject.update({ where: { id }, data: { shareId } });
  return { shareId };
}

/** Public read. Returns only what the viewer needs: no owner id, no email. */
export async function getSharedProject(shareId: string) {
  const p = await prisma.playgroundProject.findUnique({ where: { shareId } });
  if (!p) return null;
  const { id: _id, shareId: _s, ...rest } = toView(p);
  return rest;
}
