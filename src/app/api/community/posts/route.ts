import { api } from "@/lib/handler";
import { requireUser, parseJsonBody, parseQuery, enforceRateLimit } from "@/lib/route";
import { getSessionUser } from "@/lib/session";
import { createPost, listPosts } from "@/lib/community/service";
import { postListSchema, postSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";

export const GET = api(async (req) => {
  const q = parseQuery(req.url, postListSchema);
  return listPosts({ q: q.q, tag: q.tag, kind: q.kind, sort: q.sort, saved: !!q.saved, following: !!q.following, groupId: q.group, page: q.page }, await getSessionUser());
});

export const POST = api(async (req) => {
  const user = await requireUser("Log in to post.");
  enforceRateLimit(`post:${user.id}`, 5, 600_000, "posts");
  return createPost(user, await parseJsonBody(req, postSchema));
}, 201);
