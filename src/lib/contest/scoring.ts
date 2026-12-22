// Pure contest scoring. Scores are always derived from submissions, never accepted from a client.

export interface ContestSubmission {
  id: string;
  userId: string;
  problemId: string;
  status: string;
  createdAt: Date;
}

export interface Participant {
  userId: string;
  /** Contest start for LIVE participants, or the participant's own start for VIRTUAL ones. */
  startAt: Date;
}

export interface ProblemScore {
  solved: boolean;
  wrongAttempts: number;
  solvedAtMinute: number | null;
  penalty: number;
}

export interface Standing {
  userId: string;
  rank: number;
  solved: number;
  penalty: number;
  lastAcceptedMs: number;
  problems: Record<string, ProblemScore>;
}

/** Statuses that add a penalty when the problem is later solved. Compile and judge errors do not. */
const PENALTY_STATUSES = new Set(["WRONG_ANSWER", "RUNTIME_ERROR", "TIME_LIMIT_EXCEEDED", "MEMORY_LIMIT_EXCEEDED"]);

/** A submission counts only if it was received in [start, end). The end instant itself is too late. */
export function isWithinWindow(at: Date, start: Date, durationMs: number): boolean {
  const t = at.getTime();
  return t >= start.getTime() && t < start.getTime() + durationMs;
}

export function computeLeaderboard(params: {
  participants: Participant[];
  problemIds: string[];
  submissions: ContestSubmission[];
  penaltyMinutes: number;
  durationMs: number;
}): Standing[] {
  const { participants, problemIds, penaltyMinutes, durationMs } = params;
  const problemSet = new Set(problemIds);
  const startByUser = new Map(participants.map((p) => [p.userId, p.startAt]));

  // Deterministic order regardless of the order rows were read or inserted.
  const subs = params.submissions
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const state = new Map<string, Map<string, ProblemScore>>();
  const lastAccepted = new Map<string, number>();

  for (const p of participants) {
    state.set(p.userId, new Map(problemIds.map((id) => [id, { solved: false, wrongAttempts: 0, solvedAtMinute: null, penalty: 0 }])));
  }

  for (const s of subs) {
    const start = startByUser.get(s.userId);
    if (!start || !problemSet.has(s.problemId)) continue;
    if (!isWithinWindow(s.createdAt, start, durationMs)) continue;
    const score = state.get(s.userId)!.get(s.problemId)!;
    if (score.solved) continue; // a later accepted (or any) submission never scores twice
    if (s.status === "ACCEPTED") {
      const elapsed = s.createdAt.getTime() - start.getTime();
      score.solved = true;
      score.solvedAtMinute = Math.floor(elapsed / 60000);
      score.penalty = score.solvedAtMinute + score.wrongAttempts * penaltyMinutes;
      lastAccepted.set(s.userId, Math.max(lastAccepted.get(s.userId) ?? 0, elapsed));
    } else if (PENALTY_STATUSES.has(s.status)) {
      score.wrongAttempts++;
    }
    // PENDING, RUNNING, COMPILATION_ERROR and INTERNAL_ERROR change nothing.
  }

  const rows = participants.map((p) => {
    const probs = state.get(p.userId)!;
    let solved = 0;
    let penalty = 0;
    for (const v of probs.values()) {
      if (v.solved) {
        solved++;
        penalty += v.penalty;
      }
    }
    return { userId: p.userId, solved, penalty, lastAcceptedMs: lastAccepted.get(p.userId) ?? 0, problems: Object.fromEntries(probs) };
  });

  rows.sort(
    (a, b) =>
      b.solved - a.solved ||
      a.penalty - b.penalty ||
      a.lastAcceptedMs - b.lastAcceptedMs ||
      (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0),
  );

  // Competition ranking: participants identical on solved, penalty and last accepted time share a rank.
  const out: Standing[] = [];
  rows.forEach((r, i) => {
    const prev = out[i - 1];
    const tied = prev && prev.solved === r.solved && prev.penalty === r.penalty && prev.lastAcceptedMs === r.lastAcceptedMs;
    out.push({ ...r, rank: tied ? prev.rank : i + 1 });
  });
  return out;
}

export type ContestPhase = "UPCOMING" | "RUNNING" | "ENDED";

export function contestPhase(now: Date, startsAt: Date, endsAt: Date): ContestPhase {
  if (now.getTime() < startsAt.getTime()) return "UPCOMING";
  if (now.getTime() < endsAt.getTime()) return "RUNNING";
  return "ENDED";
}

/** Editorials and hints stay hidden until the contest has ended. */
export function editorialUnlocked(phase: ContestPhase): boolean {
  return phase === "ENDED";
}

export type Participation =
  | { mode: "LIVE"; startAt: Date; endAt: Date }
  | { mode: "VIRTUAL"; startAt: Date; endAt: Date }
  | null;

/** The window a user may currently submit in. Computed only from server time and stored registrations. */
export function activeParticipation(
  now: Date,
  contest: { startsAt: Date; endsAt: Date },
  regs: { mode: "LIVE" | "VIRTUAL"; startedAt: Date | null }[],
): Participation {
  const durationMs = contest.endsAt.getTime() - contest.startsAt.getTime();
  if (regs.some((r) => r.mode === "LIVE") && isWithinWindow(now, contest.startsAt, durationMs)) {
    return { mode: "LIVE", startAt: contest.startsAt, endAt: contest.endsAt };
  }
  const v = regs.find((r) => r.mode === "VIRTUAL" && r.startedAt);
  if (v?.startedAt && isWithinWindow(now, v.startedAt, durationMs)) {
    return { mode: "VIRTUAL", startAt: v.startedAt, endAt: new Date(v.startedAt.getTime() + durationMs) };
  }
  return null;
}

