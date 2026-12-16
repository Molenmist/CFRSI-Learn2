import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { claimCourseCertificate, claimSkillCertificate, listOwnCertificates } from "@/lib/certificates/service";
import { claimSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const GET = api(async () => (await listOwnCertificates((await requireUser()).id)).map((c) => ({ publicId: c.publicId, title: c.title, kind: c.kind, status: c.status, issuedAt: c.issuedAt })));
export const POST = api(async (req) => {
  const user = await requireUser("Log in to claim a certificate.");
  enforceRateLimit(`cert:${user.id}`, 10, 3_600_000, "certificate requests");
  const { kind, slug } = await parseJsonBody(req, claimSchema);
  const c = kind === "COURSE" ? await claimCourseCertificate(user.id, slug) : await claimSkillCertificate(user.id, slug);
  return { publicId: c.publicId, title: c.title };
}, 201);
