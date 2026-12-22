import type { CodeListing, Language, Listing } from "@/engine/visualization/types";
import { LANGUAGES } from "@/engine/visualization/types";

const MARK = /\s*(?:\/\/|#)\s*@([A-Za-z0-9_,-]+)\s*$/;

/**
 * Parses source annotated with trailing `// @anchor` (or `# @anchor`) markers. The markers are
 * removed from the displayed code and turned into line numbers, so highlighting cannot go out of
 * step with the code through hand-counted line numbers.
 */
export function parseListing(source: string): Listing {
  const anchors: Record<string, number[]> = {};
  const lines = source.replace(/^\n/, "").replace(/\s+$/, "").split("\n").map((raw, i) => {
    const m = MARK.exec(raw);
    if (!m) return raw;
    for (const name of m[1].split(",")) (anchors[name] ??= []).push(i + 1);
    return raw.replace(MARK, "");
  });
  return { code: lines.join("\n"), anchors };
}

export function makeListing(src: { pseudocode: string; javascript: string; python: string }): CodeListing {
  return { pseudocode: parseListing(src.pseudocode), javascript: parseListing(src.javascript), python: parseListing(src.python) };
}

/** Lines to highlight for a frame anchor in the chosen language. Empty if the anchor is unknown. */
export function linesFor(listing: CodeListing, language: Language, anchor: string): number[] {
  return listing[language].anchors[anchor] ?? [];
}

/** Anchors that a trace uses but a listing does not define, per language. Used by tests. */
export function missingAnchors(listing: CodeListing, anchors: Iterable<string>): Record<Language, string[]> {
  const used = [...new Set(anchors)];
  const out = {} as Record<Language, string[]>;
  for (const lang of LANGUAGES) out[lang] = used.filter((a) => !(a in listing[lang].anchors));
  return out;
}
