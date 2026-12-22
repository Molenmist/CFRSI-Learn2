export interface SpamInput {
  title?: string;
  body: string;
  /** Normalised bodies the same author posted recently. */
  recentBodies?: string[];
  accountAgeMs: number;
  /** Extra phrases to block, from platform settings. */
  blockedPhrases?: string[];
}
export type SpamResult = { ok: true } | { ok: false; reason: string };

export const LIMITS = { titleMin: 5, titleMax: 200, bodyMin: 2, bodyMax: 20_000 };
const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;

export function normalizeBody(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Cheap, explainable checks. They reject obvious abuse; they are not a substitute for moderation. */
export function checkSpam(input: SpamInput): SpamResult {
  const body = input.body.trim();
  if (input.title !== undefined) {
    const t = input.title.trim();
    if (t.length < LIMITS.titleMin) return { ok: false, reason: `The title needs at least ${LIMITS.titleMin} characters.` };
    if (t.length > LIMITS.titleMax) return { ok: false, reason: `The title can have at most ${LIMITS.titleMax} characters.` };
  }
  if (body.length < LIMITS.bodyMin) return { ok: false, reason: "That is too short to post." };
  if (body.length > LIMITS.bodyMax) return { ok: false, reason: "That is too long to post." };

  const links = (body.match(URL_RE) ?? []).length;
  const newAccount = input.accountAgeMs < 24 * 60 * 60 * 1000;
  if (links > (newAccount ? 1 : 3)) return { ok: false, reason: newAccount ? "New accounts can include one link per post." : "Too many links in one post." };

  if (/(.)\1{24,}/.test(body)) return { ok: false, reason: "Please avoid long runs of repeated characters." };
  const words = body.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 10) {
    const counts = new Map<string, number>();
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    if (Math.max(...counts.values()) / words.length > 0.5) return { ok: false, reason: "That post repeats the same word too much." };
  }
  const letters = body.replace(/[^A-Za-z]/g, "");
  if (letters.length > 30 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.8) return { ok: false, reason: "Please do not write in all capitals." };

  const norm = normalizeBody(body);
  if ((input.recentBodies ?? []).some((b) => b === norm)) return { ok: false, reason: "You already posted exactly that." };
  const lower = norm;
  for (const phrase of input.blockedPhrases ?? []) {
    if (phrase.trim() && lower.includes(phrase.trim().toLowerCase())) return { ok: false, reason: "That post contains a phrase that is not allowed." };
  }
  return { ok: true };
}

/** Delta to apply to a score when a vote changes from `prev` to `next` (each -1, 0 or 1). */
export function voteDelta(prev: number, next: number): number {
  const clamp = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
  return clamp(next) - clamp(prev);
}

/** Unique @usernames in a body, at most `max`, in order of appearance. */
export function extractMentions(body: string, max = 10): string[] {
  const seen = new Set<string>();
  for (const m of body.matchAll(/(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{3,30})\b/g)) {
    seen.add(m[1].toLowerCase());
    if (seen.size >= max) break;
  }
  return [...seen];
}

export function parseTags(raw: string[]): string[] {
  const out = new Set<string>();
  for (const t of raw) {
    const clean = t.trim().toLowerCase().replace(/[^a-z0-9+#.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
    if (clean.length >= 2) out.add(clean);
    if (out.size >= 5) break;
  }
  return [...out];
}

/** Who may see a piece of content. Group content is for members only. */
export function canViewContent(c: { status: string; authorId: string; groupId: string | null }, viewer: { id: string; isModerator: boolean; memberOfGroup: boolean } | null): boolean {
  if (c.groupId && !(viewer && (viewer.memberOfGroup || viewer.isModerator))) return false;
  if (c.status === "PUBLISHED") return true;
  if (!viewer) return false;
  if (viewer.isModerator) return true;
  return c.status === "HIDDEN" && viewer.id === c.authorId; // authors see their own hidden content, never removed content
}
