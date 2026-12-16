import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { activeParticipation, computeLeaderboard, contestPhase, type ContestPhase } from "@/lib/contest/scoring";

export interface ContestSummary {
  slug: string;
  title: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  phase: ContestPhase;
  problemCount: number;
}

export async function listContests(): Promise<ContestSummary[]> {
  const now = new Date();
  const rows = await prisma.contest.findMany({
    where: { published: true },
    orderBy: { startsAt: "desc" },
    select: { slug: true, title: true, description: true, startsAt: true, endsAt: true, _count: { select: { problems: true } } },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, phase: contestPhase(now, c.startsAt, c.endsAt), problemCount: _count.problems }));
}

export async function getContestPage(slug: string, userId: string | null) {
  const contest = await prisma.contest.findFirst({
    where: { slug, published: true },
    select: {
      id: true, slug: true, title: true, description: true, startsAt: true, endsAt: true, penaltyMinutes: true,
      problems: { orderBy: { position: "asc" }, select: { label: true, problem: { select: { slug: true, title: true, difficulty: true } } } },
    },
  });
  if (!contest) return null;
  const now = new Date();
  const phase = contestPhase(now, contest.startsAt, contest.endsAt);
  const regs = userId ? await prisma.contestRegistration.findMany({ where: { contestId: contest.id, userId }, select: { mode: true, startedAt: true } }) : [];
  const participation = activeParticipation(now, contest, regs);
  const registeredLive = regs.some((r) => r.mode === "LIVE");
  const virtual = regs.find((r) => r.mode === "VIRTUAL") ?? null;
  // Problem titles stay hidden until the contest has started or the viewer is in a virtual run.
  const showProblems = phase !== "UPCOMING" || participation !== null;
  return {
    contest: { ...contest, problems: showProblems ? contest.problems.map((p) => ({ label: p.label, slug: p.problem.slug, title: p.problem.title, difficulty: p.problem.difficulty })) : [] },
    phase, now, participation, registeredLive,
    virtualStartedAt: virtual?.startedAt ?? null,
    editorialsOpen: phase === "ENDED",
  };
}

export async function registerForContest(userId: string, slug: string) {
  const contest = await prisma.contest.findFirst({ where: { slug, published: true }, select: { id: true, endsAt: true } });
  if (!contest) throw new ServiceError(404, "NOT_FOUND", "Contest not found.");
  if (Date.now() >= contest.endsAt.getTime()) throw new ServiceError(409, "CONTEST_ENDED", "This contest has ended. You can start a virtual run instead.");
  await prisma.contestRegistration.upsert({
    where: { contestId_userId_mode: { contestId: contest.id, userId, mode: "LIVE" } },
    update: {},
    create: { contestId: contest.id, userId, mode: "LIVE" },
  });
}

export async function startVirtualRun(userId: string, slug: string) {
  const contest = await prisma.contest.findFirst({ where: { slug, published: true }, select: { id: true, endsAt: true } });
  if (!contest) throw new ServiceError(404, "NOT_FOUND", "Contest not found.");
  if (Date.now() < contest.endsAt.getTime()) throw new ServiceError(409, "CONTEST_NOT_ENDED", "Virtual runs open after the contest ends.");
  const existing = await prisma.contestRegistration.findUnique({ where: { contestId_userId_mode: { contestId: contest.id, userId, mode: "VIRTUAL" } } });
  if (existing) throw new ServiceError(409, "VIRTUAL_USED", "You already started a virtual run for this contest.");
  await prisma.contestRegistration.create({ data: { contestId: contest.id, userId, mode: "VIRTUAL", startedAt: new Date() } });
}

/**
 * Statement access rule. UPCOMING: nobody. RUNNING: registered live participants. ENDED: everyone (practice).
 * A user inside a virtual window also qualifies. Editorials follow the contest phase, not the participant.
 */
export async function getContestProblemAccess(userId: string | null, slug: string, label: string) {
  const contest = await prisma.contest.findFirst({
    where: { slug, published: true },
    select: { id: true, startsAt: true, endsAt: true, problems: { where: { label }, select: { problem: { select: { slug: true } } } } },
  });
  const target = contest?.problems[0]?.problem.slug;
  if (!contest || !target) return null;
  const now = new Date();
  const phase = contestPhase(now, contest.startsAt, contest.endsAt);
  const regs = userId ? await prisma.contestRegistration.findMany({ where: { contestId: contest.id, userId }, select: { mode: true, startedAt: true } }) : [];
  const participation = activeParticipation(now, contest, regs);
  const allowed = phase === "ENDED" || (phase === "RUNNING" && participation?.mode === "LIVE");
  return { allowed, problemSlug: target, phase, editorialOpen: phase === "ENDED" };
}

/** Resolves who may submit right now and to which problem. Throws a ServiceError describing why not. */
export async function resolveContestSubmission(userId: string, slug: string, label: string, receivedAt: Date) {
  const contest = await prisma.contest.findFirst({
    where: { slug, published: true },
    select: { id: true, startsAt: true, endsAt: true, problems: { where: { label }, select: { problemId: true } } },
  });
  if (!contest) throw new ServiceError(404, "NOT_FOUND", "Contest not found.");
  const problemId = contest.problems[0]?.problemId;
  if (!problemId) throw new ServiceError(404, "NOT_FOUND", "That problem is not part of this contest.");
  const regs = await prisma.contestRegistration.findMany({ where: { contestId: contest.id, userId }, select: { mode: true, startedAt: true } });
  const participation = activeParticipation(receivedAt, contest, regs);
  if (!participation) {
    if (receivedAt.getTime() < contest.startsAt.getTime()) throw new ServiceError(403, "NOT_STARTED", "The contest has not started yet.");
    if (!regs.length) throw new ServiceError(403, "NOT_REGISTERED", "Register for the contest before submitting.");
    throw new ServiceError(403, "CONTEST_CLOSED", "Your contest window is over. Submissions are no longer accepted.");
  }
  return { contestId: contest.id, problemId, mode: participation.mode };
}

/** Public leaderboard row. Internal user ids are deliberately not included. */
export interface LeaderboardRow {
  rank: number;
  displayName: string;
  isYou: boolean;
  solved: number;
  penalty: number;
  cells: Record<string, { solved: boolean; wrongAttempts: number; solvedAtMinute: number | null }>;
}

export async function getLeaderboard(slug: string, mode: "LIVE" | "VIRTUAL", viewerId: string | null) {
  const contest = await prisma.contest.findFirst({
    where: { slug, published: true },
    select: { id: true, startsAt: true, endsAt: true, penaltyMinutes: true, problems: { orderBy: { position: "asc" }, select: { label: true, problemId: true } } },
  });
  if (!contest) return null;
  const durationMs = contest.endsAt.getTime() - contest.startsAt.getTime();
  const regs = await prisma.contestRegistration.findMany({
    where: { contestId: contest.id, mode },
    select: { userId: true, startedAt: true, user: { select: { username: true, name: true, profileVisibility: true } } },
  });
  const participants = regs.flatMap((r) => {
    const startAt = mode === "LIVE" ? contest.startsAt : r.startedAt;
    return startAt ? [{ userId: r.userId, startAt }] : [];
  });
  const submissions = await prisma.submission.findMany({
    where: { contestId: contest.id, contestMode: mode },
    select: { id: true, userId: true, problemId: true, status: true, createdAt: true },
  });
  const standings = computeLeaderboard({
    participants, problemIds: contest.problems.map((p) => p.problemId), submissions,
    penaltyMinutes: contest.penaltyMinutes, durationMs,
  });
  const names = new Map(regs.map((r) => [r.userId, r.user.profileVisibility === "PRIVATE" ? "Private participant" : r.user.username ?? r.user.name ?? "Participant"]));
  const labelByProblem = new Map(contest.problems.map((p) => [p.problemId, p.label]));
  const rows: LeaderboardRow[] = standings.map((s) => ({
    rank: s.rank,
    displayName: names.get(s.userId) ?? "Participant",
    isYou: viewerId !== null && s.userId === viewerId,
    solved: s.solved,
    penalty: s.penalty,
    cells: Object.fromEntries(
      Object.entries(s.problems).map(([pid, v]) => [labelByProblem.get(pid) ?? pid, { solved: v.solved, wrongAttempts: v.wrongAttempts, solvedAtMinute: v.solvedAtMinute }]),
    ),
  }));
  return {
    rows,
    labels: contest.problems.map((p) => p.label),
    final: Date.now() >= contest.endsAt.getTime(),
    penaltyMinutes: contest.penaltyMinutes,
  };
}
