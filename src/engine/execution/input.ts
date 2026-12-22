export const MAX_VIS_ARRAY = 24;

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

/** Parses "5, 3 8 1" into numbers. Accepts commas, spaces and semicolons; rejects anything else. */
export function parseNumberList(text: string, max = MAX_VIS_ARRAY): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const out = parts.map((p) => {
    const n = Number(p);
    if (!Number.isFinite(n)) throw new InputError(`"${p}" is not a number.`);
    return n;
  });
  return assertNumbers(out, max);
}

export function assertNumbers(arr: readonly number[], max = MAX_VIS_ARRAY): number[] {
  if (arr.length > max) throw new InputError(`Use at most ${max} values for a visualization.`);
  if (arr.some((n) => !Number.isFinite(n))) throw new InputError("Values must be finite numbers.");
  return [...arr];
}

export function assertSorted(arr: readonly number[]): void {
  for (let i = 1; i < arr.length; i++) if (arr[i - 1] > arr[i]) throw new InputError("Binary search needs a sorted array.");
}
