import { api } from "@/lib/handler";
import { requireUser, enforceRateLimit } from "@/lib/route";
import { ServiceError } from "@/lib/service-error";
import { MAX_UPLOAD_BYTES } from "@/lib/storage/upload";
import { createDocument } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

// Multipart form: courseSlug, title, kind, text (optional), file (optional). Teachers and admins only (checked in the service).
export const POST = api(async (req) => {
  const user = await requireUser();
  enforceRateLimit(`doc-upload:${user.id}`, 20, 3_600_000, "uploads");
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 128 * 1024) throw new ServiceError(413, "TOO_LARGE", "The upload is larger than 5 MB.");
  const form = await req.formData().catch(() => { throw new ServiceError(400, "BAD_FORM", "Send the form as multipart/form-data."); });
  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_UPLOAD_BYTES) throw new ServiceError(413, "TOO_LARGE", "The file is larger than 5 MB.");
  return createDocument(user, {
    courseSlug: String(form.get("courseSlug") ?? ""),
    title: String(form.get("title") ?? ""),
    kind: String(form.get("kind") ?? ""),
    bodyText: String(form.get("text") ?? ""),
    file: hasFile ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) } : null,
  });
}, 201);
