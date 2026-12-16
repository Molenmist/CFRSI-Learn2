import { api } from "@/lib/handler";
import { requireUser, enforceRateLimit } from "@/lib/route";
import { submitProject } from "@/lib/projects/service";
import { MAX_UPLOAD_BYTES } from "@/lib/storage/upload";
import { ServiceError } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// multipart/form-data: file, notes (optional), isPublic ("true" or "false"). Type, size and content are validated in the service.
export const POST = api<{ slug: string }>(async (req, { slug }) => {
  const user = await requireUser("Log in to submit projects.");
  enforceRateLimit(`upload:${user.id}`, 10, 3_600_000, "uploads");
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) throw new ServiceError(413, "TOO_LARGE", "The upload is larger than 5 MB.");
  const form = await req.formData().catch(() => { throw new ServiceError(400, "BAD_FORM", "Send the file as multipart/form-data."); });
  const file = form.get("file");
  if (!(file instanceof File)) throw new ServiceError(400, "NO_FILE", "Choose a file to upload.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ServiceError(413, "TOO_LARGE", "The file is larger than 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  return submitProject(user.id, slug, { fileName: file.name, bytes, notes: String(form.get("notes") ?? ""), isPublic: form.get("isPublic") === "true" });
}, 201);
