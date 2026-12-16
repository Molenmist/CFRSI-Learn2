import { getSessionUser } from "@/lib/session";
import { readDocumentFile } from "@/lib/documents/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Access is decided in the service. Served as a download with a fixed type and nosniff, so an upload can never run as a page.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const f = await readDocumentFile(await getSessionUser(), id);
    const safeName = f.fileName.replace(/[^A-Za-z0-9._-]+/g, "_");
    return new Response(f.bytes as BodyInit, {
      headers: {
        "Content-Type": f.mime, "Content-Disposition": `attachment; filename="${safeName}"`, "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
