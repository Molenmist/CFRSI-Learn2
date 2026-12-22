// Dependency-free, single-page, text-only PDF writer for certificates (A4 landscape, standard Helvetica fonts).
// Limitation: standard PDF fonts cover Latin-1 only. Other characters are replaced with "?" in the PDF; the web
// verification page shows the full, correct name.

const W = 842;
const H = 595;

function latin1(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    out += c >= 32 && c <= 255 && c !== 127 ? ch : "?";
  }
  return out;
}
function esc(s: string): string {
  return latin1(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
/** Helvetica averages about 0.5 em per character. Good enough to centre text. */
const textWidth = (s: string, size: number) => s.length * size * 0.5;

export interface CertificatePdfInput {
  recipientName: string;
  title: string;
  publicId: string;
  issuedAt: Date;
  verifyUrl: string;
  kind: "COURSE" | "SKILL";
}

export function buildCertificatePdf(c: CertificatePdfInput): Uint8Array {
  const lines: string[] = [];
  const text = (s: string, size: number, y: number, bold = false, gray = 0) => {
    const clean = latin1(s).slice(0, 90);
    const x = Math.max(30, (W - textWidth(clean, size)) / 2);
    lines.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${gray} g ${x.toFixed(1)} ${y} Td (${esc(clean)}) Tj ET`);
  };
  lines.push("0.086 0.475 0.733 RG 4 w 30 30 782 535 re S", "0.153 0.545 0.263 RG 1 w 40 40 762 515 re S");
  text("CFRSI Learn", 18, 515, true, 0.09);
  // Plain ASCII apostrophe: the PDF writer only encodes Latin-1.
  text("Centre for Future Ready Skilling and Innovation | Dr. Reddy's Foundation", 11, 493, false, 0.3);
  text(c.kind === "COURSE" ? "Certificate of Course Completion" : "Certificate of Skill Achievement", 30, 450, true);
  text("This certifies that", 14, 400, false, 0.3);
  text(c.recipientName, 34, 350, true);
  text(c.kind === "COURSE" ? "has completed the course" : "has demonstrated the skill", 14, 305, false, 0.3);
  text(c.title, 24, 265, true);
  text(`Issued on ${c.issuedAt.toISOString().slice(0, 10)}`, 13, 215);
  text(`Certificate ID: ${c.publicId}`, 13, 190);
  text(`Verify at ${c.verifyUrl}`, 11, 165, false, 0.3);
  text("Issued by CFRSI Learn, a free learning platform. This is not an accredited qualification.", 10, 90, false, 0.4);

  const stream = lines.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // All content is Latin-1 by construction, so one byte per character.
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i);
  return bytes;
}
