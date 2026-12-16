// Crockford base32 without ambiguous letters, so IDs can be read aloud and typed without mistakes.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** `LW-XXXX-XXXX-XXXX`: 12 characters from 32 symbols = 60 bits, so IDs cannot be guessed or enumerated. */
export function generatePublicId(randomBytes: Uint8Array): string {
  if (randomBytes.length < 12) throw new Error("Need 12 random bytes.");
  let s = "";
  for (let i = 0; i < 12; i++) s += ALPHABET[randomBytes[i] & 31];
  return `LW-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

const ID_RE = /^LW-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;
export const isValidPublicId = (id: string) => ID_RE.test(id);
/** Lenient input handling for the verification form: trims, upper-cases. */
export const normalizePublicId = (raw: string) => raw.trim().toUpperCase();
