import { verifyCertificate } from "@/lib/certificates/service";
import { buildCertificatePdf } from "@/lib/certificates/pdf";
import { enforceRateLimit, clientIp } from "@/lib/route";
import { apiError } from "@/lib/http";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Public by certificate id, like the verification page: the PDF contains exactly what that page shows.
export async function GET(req: Request, { params }: { params: Promise<{ publicId: string }> }) {
  try {
    enforceRateLimit(`cert-pdf:${clientIp(req)}`, 30, 60_000, "downloads");
    const { publicId } = await params;
    const c = await verifyCertificate(publicId);
    if (!c || c.status !== "ISSUED") return apiError(404, "NOT_FOUND", "Certificate not found.");
    // Certificates must always carry the canonical domain, never the host that happened to serve the request.
    const origin = (process.env.APP_URL || process.env.AUTH_URL || "https://learn.cfrsi.in").replace(/\/$/, "");
    const pdf = buildCertificatePdf({ recipientName: c.recipientName, title: c.title, publicId: c.publicId, issuedAt: c.issuedAt, kind: c.kind, verifyUrl: `${origin}/verify/${c.publicId}` });
    return new Response(pdf as BodyInit, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${c.publicId}.pdf"`, "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
