import type { Language } from "@/engine/visualization/types";

export type Token = { text: string; kind: "kw" | "str" | "num" | "com" | "fn" | "plain" };

const KW: Record<Language, string[]> = {
  javascript: ["function", "const", "let", "var", "return", "if", "else", "for", "while", "break", "continue", "new", "true", "false", "null", "of", "in"],
  python: ["def", "return", "if", "elif", "else", "for", "while", "in", "range", "not", "and", "or", "break", "continue", "True", "False", "None", "is", "import"],
  pseudocode: ["procedure", "function", "return", "if", "then", "else", "for", "to", "downto", "down", "while", "do", "loop", "and", "or", "not", "swap", "stop", "true", "false", "copy", "of", "the"],
};

/** Small, dependency-free tokenizer: enough to colour keywords, numbers, strings and comments. */
export function tokenize(line: string, lang: Language): Token[] {
  const kw = new Set(KW[lang]);
  const out: Token[] = [];
  const re = /(\/\/.*$|#.*$)|("[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\()|([A-Za-z_][A-Za-z0-9_]*)|(\s+|.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1]) out.push({ text: m[1], kind: "com" });
    else if (m[2]) out.push({ text: m[2], kind: "str" });
    else if (m[3]) out.push({ text: m[3], kind: "num" });
    else if (m[4]) out.push({ text: m[4], kind: kw.has(m[4]) ? "kw" : "fn" });
    else if (m[5]) out.push({ text: m[5], kind: kw.has(m[5]) ? "kw" : "plain" });
    else out.push({ text: m[6], kind: "plain" });
  }
  return out;
}
