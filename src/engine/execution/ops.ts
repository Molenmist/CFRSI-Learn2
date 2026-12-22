import { InputError } from "./input";

export interface Op { name: string; args: number[] }
export const MAX_OPS = 40;

/**
 * Parses "push 5, push 3; pop" into operations. Unknown names and malformed arguments are input
 * errors (the learner typed something that is not an operation). Things that are valid but
 * impossible at run time, like popping an empty stack, are shown as frames instead.
 */
export function parseOps(text: string, spec: Record<string, number>): Op[] {
  const ops = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean).map((chunk) => {
    const [rawName, ...rest] = chunk.split(/\s+/);
    const name = Object.keys(spec).find((k) => k.toLowerCase() === rawName.toLowerCase());
    if (!name) throw new InputError(`Unknown operation “${rawName}”. Use: ${Object.keys(spec).join(", ")}.`);
    if (rest.length !== spec[name]) throw new InputError(`“${name}” needs ${spec[name]} number${spec[name] === 1 ? "" : "s"}, got ${rest.length}.`);
    const args = rest.map((r) => { const n = Number(r); if (!Number.isFinite(n)) throw new InputError(`“${r}” is not a number.`); return n; });
    return { name, args };
  });
  if (ops.length > MAX_OPS) throw new InputError(`Use at most ${MAX_OPS} operations.`);
  return ops;
}
