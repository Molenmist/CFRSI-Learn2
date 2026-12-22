export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

interface Rule {
  mime: string;
  /** Magic bytes the content must start with. Null means a plain-text file. */
  magic: number[] | null;
}

// Only these extensions are accepted. Executable and script-capable web types (exe, sh, php, svg, html) are excluded.
const RULES: Record<string, Rule> = {
  zip: { mime: "application/zip", magic: [0x50, 0x4b, 0x03, 0x04] },
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  txt: { mime: "text/plain", magic: null },
  md: { mime: "text/plain", magic: null },
  js: { mime: "text/plain", magic: null },
  py: { mime: "text/plain", magic: null },
  css: { mime: "text/plain", magic: null },
  json: { mime: "text/plain", magic: null },
};
export const ALLOWED_EXTENSIONS = Object.keys(RULES);

/** Display name only. It is shown to people and used in the download header, never to build a path. */
export function safeDisplayName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "").replace(/^\.+/, "").trim().slice(0, 80);
  return cleaned || "upload";
}

function looksLikeText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export type UploadCheck = { ok: true; ext: string; mime: string; displayName: string } | { ok: false; error: string };

export function validateUpload(fileName: string, bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, error: "The file is empty." };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "The file is larger than 5 MB." };
  const displayName = safeDisplayName(fileName);
  const ext = displayName.includes(".") ? displayName.split(".").pop()!.toLowerCase() : "";
  const rule = RULES[ext];
  if (!rule) return { ok: false, error: `That file type is not allowed. Use one of: ${ALLOWED_EXTENSIONS.join(", ")}.` };
  if (rule.magic) {
    if (!rule.magic.every((b, i) => bytes[i] === b)) return { ok: false, error: `The file content does not match a .${ext} file.` };
  } else if (!looksLikeText(bytes)) {
    return { ok: false, error: `A .${ext} file must be plain UTF-8 text.` };
  }
  return { ok: true, ext, mime: rule.mime, displayName };
}
