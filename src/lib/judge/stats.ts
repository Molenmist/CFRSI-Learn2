export interface StatSubmission {
  problemId: string;
  status: string;
}

export interface ProblemStats {
  totalSubmissions: number;
  acceptedSubmissions: number;
  accuracyPercent: number;
  solvedProblemIds: string[];
}

/** Pending, running and internal-error submissions are excluded: they say nothing about the learner's code. */
export function computeProblemStats(subs: StatSubmission[]): ProblemStats {
  const judged = subs.filter((s) => !["PENDING", "RUNNING", "INTERNAL_ERROR"].includes(s.status));
  const accepted = judged.filter((s) => s.status === "ACCEPTED");
  return {
    totalSubmissions: judged.length,
    acceptedSubmissions: accepted.length,
    accuracyPercent: judged.length === 0 ? 0 : Math.round((accepted.length / judged.length) * 1000) / 10,
    solvedProblemIds: [...new Set(accepted.map((s) => s.problemId))],
  };
}
