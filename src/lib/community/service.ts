import type { ModAction, Prisma, PostKind, ReplyKind, ReportReason, VoteTarget } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { audit } from "@/lib/authz";
import { can } from "@/lib/permissions";
import { notify } from "@/lib/notifications";
import { canViewContent, checkSpam, extractMentions, normalizeBody, parseTags, voteDelta } from "@/lib/community/spam";

export const PAGE_SIZE = 20;
export interface Viewer { id: string; role: string }
const isMod = (v: Viewer | null) => !!v && can(v.role, "moderation.act");

async function blockedPhrases(): Promise<string[]> {
  const s = await prisma.platformSetting.findUnique({ where: { key: "blockedPhrases" } });
  return Array.isArray(s?.value) ? (s!.value as unknown[]).filter((x): x is string => typeof x === "string") : [];
}

async function spamGuard(userId: string, input: { title?: string; body: string }) {
  const [user, recentPosts, recentReplies] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
    prisma.post.findMany({ where: { authorId: userId, createdAt: { gt: new Date(Date.now() - 3_600_000) } }, select: { body: true }, take: 10, orderBy: { createdAt: "desc" } }),
    prisma.reply.findMany({ where: { authorId: userId, createdAt: { gt: new Date(Date.now() - 3_600_000) } }, select: { body: true }, take: 10, orderBy: { createdAt: "desc" } }),
  ]);
  const r = checkSpam({
    ...input,
    accountAgeMs: Date.now() - (user?.createdAt.getTime() ?? Date.now()),
    recentBodies: [...recentPosts, ...recentReplies].map((x) => normalizeBody(x.body)),
    blockedPhrases: await blockedPhrases(),
  });
  if (!r.ok) throw new ServiceError(422, "SPAM_CHECK", r.reason);
}

async function membership(userId: string | undefined, groupId: string | null): Promise<boolean> {
  if (!groupId || !userId) return false;
  return (await prisma.groupMember.count({ where: { groupId, userId } })) > 0;
}

async function notifyMentions(authorId: string, authorLabel: string, body: string, href: string) {
  const names = extractMentions(body);
  if (!names.length) return;
  const users = await prisma.user.findMany({ where: { OR: names.map((n) => ({ username: { equals: n, mode: "insensitive" as const } })), id: { not: authorId } }, select: { id: true } });
  for (const u of users) await notify(u.id, { type: "MENTION", title: `${authorLabel} mentioned you`, body: body.slice(0, 140), href });
}

const authorSelect = { select: { id: true, username: true, name: true, profileVisibility: true } } as const;
type AuthorRow = { id: string; username: string | null; name: string | null; profileVisibility: string };
export const displayAuthor = (a: AuthorRow) => (a.profileVisibility === "PRIVATE" && !a.username ? "Learner" : a.username ?? a.name ?? "Learner");

// ---------------------------------------------------------------- posts

export interface PostFilters { q?: string; tag?: string; kind?: PostKind; sort?: "new" | "top"; saved?: boolean; following?: boolean; groupId?: string; page: number }

export async function listPosts(f: PostFilters, viewer: Viewer | null) {
  const and: Prisma.PostWhereInput[] = [{ status: "PUBLISHED" }];
  if (f.groupId) {
    if (!(await membership(viewer?.id, f.groupId)) && !isMod(viewer)) throw new ServiceError(404, "NOT_FOUND", "Group not found.");
    and.push({ groupId: f.groupId });
  } else {
    and.push({ groupId: null }); // group posts never appear in public lists or search
  }
  if (f.kind) and.push({ kind: f.kind });
  if (f.tag) and.push({ tags: { some: { tag: { name: f.tag.toLowerCase() } } } });
  if (f.q) and.push({ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { body: { contains: f.q, mode: "insensitive" } }] });
  if (f.saved && viewer) and.push({ saves: { some: { userId: viewer.id } } });
  if (f.following && viewer) {
    const follows = await prisma.follow.findMany({ where: { followerId: viewer.id }, select: { targetType: true, targetId: true } });
    and.push({ OR: [{ authorId: { in: follows.filter((x) => x.targetType === "USER").map((x) => x.targetId) } }, { tags: { some: { tagId: { in: follows.filter((x) => x.targetType === "TAG").map((x) => x.targetId) } } } }] });
  }
  const where: Prisma.PostWhereInput = { AND: and };
  const [total, rows] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where, orderBy: f.sort === "top" ? [{ score: "desc" }, { createdAt: "desc" }] : { createdAt: "desc" },
      skip: (f.page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, kind: true, title: true, score: true, answerCount: true, acceptedReplyId: true, createdAt: true, author: authorSelect, tags: { select: { tag: { select: { name: true } } } } },
    }),
  ]);
  return {
    total, page: f.page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    items: rows.map(({ author, tags, ...p }) => ({ ...p, author: displayAuthor(author), tags: tags.map((t) => t.tag.name) })),
  };
}

export async function createPost(user: Viewer, input: { kind: PostKind; title: string; body: string; tags: string[]; groupId?: string }) {
  if (input.groupId && !(await membership(user.id, input.groupId))) throw new ServiceError(403, "NOT_A_MEMBER", "Join the group to post in it.");
  await spamGuard(user.id, input);
  const tags = parseTags(input.tags);
  const post = await prisma.$transaction(async (tx) => {
    const p = await tx.post.create({ data: { kind: input.kind, title: input.title.trim(), body: input.body.trim(), authorId: user.id, groupId: input.groupId ?? null } });
    for (const name of tags) {
      const tag = await tx.tag.upsert({ where: { name }, update: {}, create: { name } });
      await tx.postTag.create({ data: { postId: p.id, tagId: tag.id } });
    }
    return p;
  });
  await notifyMentions(user.id, "Someone", input.body, `/community/${post.id}`);
  return { id: post.id };
}

export async function editPost(userId: string, id: string, data: { title: string; body: string }) {
  const p = await prisma.post.findUnique({ where: { id }, select: { authorId: true, status: true } });
  // Only the author may edit. Moderators moderate (hide, remove, warn); they do not rewrite people's words.
  if (!p || p.authorId !== userId) throw new ServiceError(p ? 403 : 404, p ? "FORBIDDEN" : "NOT_FOUND", p ? "You can only edit your own posts." : "Post not found.");
  if (p.status !== "PUBLISHED") throw new ServiceError(409, "NOT_EDITABLE", "This post can no longer be edited.");
  await spamGuard(userId, data);
  await prisma.post.update({ where: { id }, data: { title: data.title.trim(), body: data.body.trim() } });
}

export async function getThread(id: string, viewer: Viewer | null) {
  const post = await prisma.post.findUnique({
    where: { id },
    include: { author: authorSelect, tags: { select: { tag: { select: { id: true, name: true } } } }, group: { select: { id: true, name: true } } },
  });
  const member = post ? await membership(viewer?.id, post.groupId) : false;
  const ctx = viewer ? { id: viewer.id, isModerator: isMod(viewer), memberOfGroup: member } : null;
  if (!post || !canViewContent(post, ctx)) throw new ServiceError(404, "NOT_FOUND", "Post not found.");

  const replies = await prisma.reply.findMany({ where: { postId: id }, orderBy: { createdAt: "asc" }, include: { author: authorSelect } });
  const visible = replies.filter((r) => canViewContent({ status: r.status, authorId: r.authorId, groupId: null }, ctx));
  const targetIds = [post.id, ...visible.map((r) => r.id)];
  const [votes, saved, follows] = viewer
    ? await Promise.all([
        prisma.vote.findMany({ where: { userId: viewer.id, targetId: { in: targetIds } }, select: { targetId: true, value: true } }),
        prisma.savedPost.count({ where: { userId: viewer.id, postId: id } }),
        prisma.follow.findMany({ where: { followerId: viewer.id, OR: [{ targetType: "USER", targetId: post.authorId }, { targetType: "TAG", targetId: { in: post.tags.map((t) => t.tag.id) } }] }, select: { targetType: true, targetId: true } }),
      ])
    : [[], 0, []];
  const myVote = new Map(votes.map((v) => [v.targetId, v.value]));
  const shape = (r: (typeof visible)[number]) => ({ id: r.id, parentId: r.parentId, kind: r.kind, body: r.body, score: r.score, status: r.status, createdAt: r.createdAt, author: displayAuthor(r.author), authorId: r.authorId, myVote: myVote.get(r.id) ?? 0 });
  return {
    post: { id: post.id, kind: post.kind, title: post.title, body: post.body, status: post.status, score: post.score, acceptedReplyId: post.acceptedReplyId, createdAt: post.createdAt, author: displayAuthor(post.author), authorId: post.authorId, group: post.group, tags: post.tags.map((t) => ({ id: t.tag.id, name: t.tag.name })), myVote: myVote.get(post.id) ?? 0 },
    replies: visible.map(shape),
    saved: saved > 0,
    followingAuthor: follows.some((f) => f.targetType === "USER"),
    followedTagIds: follows.filter((f) => f.targetType === "TAG").map((f) => f.targetId),
  };
}

// ---------------------------------------------------------------- replies

export async function createReply(user: Viewer, input: { postId: string; parentId?: string; kind: ReplyKind; body: string }) {
  const post = await prisma.post.findUnique({ where: { id: input.postId }, select: { id: true, kind: true, status: true, authorId: true, groupId: true, title: true } });
  const member = post ? await membership(user.id, post.groupId) : false;
  if (!post || !canViewContent({ status: post.status, authorId: post.authorId, groupId: post.groupId }, { id: user.id, isModerator: isMod(user), memberOfGroup: member }) || post.status !== "PUBLISHED") {
    throw new ServiceError(404, "NOT_FOUND", "Post not found.");
  }
  let parentAuthor: string | null = null;
  if (input.kind === "ANSWER") {
    if (post.kind !== "QUESTION") throw new ServiceError(400, "NOT_A_QUESTION", "Only questions take answers. Use a comment.");
    if (input.parentId) throw new ServiceError(400, "BAD_PARENT", "An answer cannot be a reply.");
  }
  if (input.parentId) {
    const parent = await prisma.reply.findUnique({ where: { id: input.parentId }, select: { postId: true, parentId: true, status: true, authorId: true } });
    if (!parent || parent.postId !== post.id || parent.status !== "PUBLISHED") throw new ServiceError(404, "NOT_FOUND", "The comment you are replying to was not found.");
    if (parent.parentId) throw new ServiceError(400, "TOO_DEEP", "Replies can only go one level deep.");
    parentAuthor = parent.authorId;
  }
  await spamGuard(user.id, { body: input.body });
  const reply = await prisma.$transaction(async (tx) => {
    const r = await tx.reply.create({ data: { postId: post.id, parentId: input.parentId ?? null, kind: input.kind, body: input.body.trim(), authorId: user.id } });
    if (input.kind === "ANSWER") await tx.post.update({ where: { id: post.id }, data: { answerCount: { increment: 1 } } });
    return r;
  });
  const href = `/community/${post.id}`;
  const targets = new Set([post.authorId, ...(parentAuthor ? [parentAuthor] : [])]);
  targets.delete(user.id);
  for (const id of targets) await notify(id, { type: "REPLY", title: input.kind === "ANSWER" ? "New answer to your question" : "New reply", body: input.body.slice(0, 140), href });
  await notifyMentions(user.id, "Someone", input.body, href);
  return { id: reply.id };
}

export async function editReply(userId: string, id: string, body: string) {
  const r = await prisma.reply.findUnique({ where: { id }, select: { authorId: true, status: true } });
  if (!r || r.authorId !== userId) throw new ServiceError(r ? 403 : 404, r ? "FORBIDDEN" : "NOT_FOUND", r ? "You can only edit your own replies." : "Reply not found.");
  if (r.status !== "PUBLISHED") throw new ServiceError(409, "NOT_EDITABLE", "This reply can no longer be edited.");
  await spamGuard(userId, { body });
  await prisma.reply.update({ where: { id }, data: { body: body.trim() } });
}

export async function acceptAnswer(userId: string, postId: string, replyId: string) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true, kind: true } });
  if (!post || post.authorId !== userId) throw new ServiceError(post ? 403 : 404, post ? "FORBIDDEN" : "NOT_FOUND", post ? "Only the asker can accept an answer." : "Post not found.");
  if (post.kind !== "QUESTION") throw new ServiceError(400, "NOT_A_QUESTION", "Only questions have accepted answers.");
  const reply = await prisma.reply.findFirst({ where: { id: replyId, postId, kind: "ANSWER", status: "PUBLISHED" }, select: { authorId: true } });
  if (!reply) throw new ServiceError(404, "NOT_FOUND", "Answer not found.");
  await prisma.post.update({ where: { id: postId }, data: { acceptedReplyId: replyId } });
  if (reply.authorId !== userId) await notify(reply.authorId, { type: "ACHIEVEMENT", title: "Your answer was accepted", body: "The asker marked your answer as the solution.", href: `/community/${postId}` });
}

// ---------------------------------------------------------------- votes, follows, saves

export async function setVote(user: Viewer, targetType: VoteTarget, targetId: string, value: number) {
  const target = targetType === "POST"
    ? await prisma.post.findUnique({ where: { id: targetId }, select: { authorId: true, status: true, groupId: true } })
    : await prisma.reply.findUnique({ where: { id: targetId }, select: { authorId: true, status: true, post: { select: { groupId: true } } } });
  if (!target || target.status !== "PUBLISHED") throw new ServiceError(404, "NOT_FOUND", "Nothing to vote on.");
  const groupId = "groupId" in target ? target.groupId : (target as { post: { groupId: string | null } }).post.groupId;
  if (groupId && !(await membership(user.id, groupId))) throw new ServiceError(404, "NOT_FOUND", "Nothing to vote on.");
  if (target.authorId === user.id) throw new ServiceError(403, "OWN_CONTENT", "You cannot vote on your own content.");
  const next = value > 0 ? 1 : value < 0 ? -1 : 0;
  return prisma.$transaction(async (tx) => {
    const key = { userId_targetType_targetId: { userId: user.id, targetType, targetId } };
    const prev = (await tx.vote.findUnique({ where: key }))?.value ?? 0;
    const delta = voteDelta(prev, next);
    if (next === 0) await tx.vote.deleteMany({ where: { userId: user.id, targetType, targetId } });
    else await tx.vote.upsert({ where: key, update: { value: next }, create: { userId: user.id, targetType, targetId, value: next } });
    // The score is changed by the computed delta inside the transaction, never set from a client number.
    const updated = targetType === "POST"
      ? await tx.post.update({ where: { id: targetId }, data: { score: { increment: delta } }, select: { score: true } })
      : await tx.reply.update({ where: { id: targetId }, data: { score: { increment: delta } }, select: { score: true } });
    return { score: updated.score, myVote: next };
  });
}

export async function setFollow(user: Viewer, targetType: "USER" | "TAG", targetId: string, on: boolean) {
  if (targetType === "USER" && targetId === user.id) throw new ServiceError(400, "SELF", "You cannot follow yourself.");
  const exists = targetType === "USER" ? await prisma.user.count({ where: { id: targetId, suspendedAt: null } }) : await prisma.tag.count({ where: { id: targetId } });
  if (!exists) throw new ServiceError(404, "NOT_FOUND", "Nothing to follow.");
  if (on) await prisma.follow.createMany({ data: [{ followerId: user.id, targetType, targetId }], skipDuplicates: true });
  else await prisma.follow.deleteMany({ where: { followerId: user.id, targetType, targetId } });
}

export async function setSaved(user: Viewer, postId: string, on: boolean) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { status: true, authorId: true, groupId: true } });
  const member = post ? await membership(user.id, post.groupId) : false;
  if (!post || !canViewContent(post, { id: user.id, isModerator: isMod(user), memberOfGroup: member })) throw new ServiceError(404, "NOT_FOUND", "Post not found.");
  if (on) await prisma.savedPost.createMany({ data: [{ userId: user.id, postId }], skipDuplicates: true });
  else await prisma.savedPost.deleteMany({ where: { userId: user.id, postId } });
}

// ---------------------------------------------------------------- reports and moderation

export async function reportContent(user: Viewer, input: { targetType: VoteTarget; targetId: string; reason: ReportReason; details?: string }) {
  const target = input.targetType === "POST"
    ? await prisma.post.findUnique({ where: { id: input.targetId }, select: { authorId: true, status: true, groupId: true } })
    : await prisma.reply.findUnique({ where: { id: input.targetId }, select: { authorId: true, status: true, post: { select: { groupId: true } } } });
  if (!target || target.status === "REMOVED") throw new ServiceError(404, "NOT_FOUND", "Nothing to report.");
  const groupId = "groupId" in target ? target.groupId : (target as { post: { groupId: string | null } }).post.groupId;
  if (groupId && !(await membership(user.id, groupId))) throw new ServiceError(404, "NOT_FOUND", "Nothing to report.");
  if (target.authorId === user.id) throw new ServiceError(400, "OWN_CONTENT", "You cannot report your own content.");
  await prisma.report.createMany({ data: [{ reporterId: user.id, targetType: input.targetType, targetId: input.targetId, reason: input.reason, details: input.details?.slice(0, 500) ?? null }], skipDuplicates: true });
}

export async function listReports(status: "OPEN" | "ACTIONED" | "DISMISSED", page: number) {
  const where = { status };
  const [total, rows] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({ where, orderBy: { createdAt: "asc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { reporter: { select: { username: true, name: true } } } }),
  ]);
  const posts = await prisma.post.findMany({ where: { id: { in: rows.filter((r) => r.targetType === "POST").map((r) => r.targetId) } }, select: { id: true, title: true, body: true, status: true, authorId: true } });
  const replies = await prisma.reply.findMany({ where: { id: { in: rows.filter((r) => r.targetType === "REPLY").map((r) => r.targetId) } }, select: { id: true, postId: true, body: true, status: true, authorId: true } });
  const pm = new Map(posts.map((p) => [p.id, p]));
  const rm = new Map(replies.map((r) => [r.id, r]));
  return {
    total, page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    items: rows.map((r) => {
      const t = r.targetType === "POST" ? pm.get(r.targetId) : rm.get(r.targetId);
      return {
        id: r.id, targetType: r.targetType, targetId: r.targetId, reason: r.reason, details: r.details, status: r.status, createdAt: r.createdAt, action: r.action, note: r.note,
        reporter: r.reporter.username ?? r.reporter.name ?? "Learner",
        excerpt: t ? ("title" in t ? `${t.title}: ${t.body}` : t.body).slice(0, 240) : "(content deleted)",
        contentStatus: t?.status ?? null,
        href: r.targetType === "POST" ? `/community/${r.targetId}` : t && "postId" in t ? `/community/${t.postId}` : null,
      };
    }),
  };
}

/** Hide, remove, restore or warn, or dismiss the report. Always audited. Moderators cannot act on staff content. */
export async function actOnReport(moderator: Viewer, reportId: string, action: ModAction | "DISMISS", note?: string) {
  if (!can(moderator.role, "moderation.act")) throw new ServiceError(403, "FORBIDDEN", "You do not have permission to moderate.");
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) throw new ServiceError(404, "NOT_FOUND", "Report not found.");
  const target = report.targetType === "POST"
    ? await prisma.post.findUnique({ where: { id: report.targetId }, select: { authorId: true, author: { select: { role: true } } } })
    : await prisma.reply.findUnique({ where: { id: report.targetId }, select: { authorId: true, author: { select: { role: true } } } });
  if (!target && action !== "DISMISS") throw new ServiceError(404, "NOT_FOUND", "The reported content no longer exists.");
  if (target && ["ADMIN", "SUPER_ADMIN"].includes(target.author.role) && !["ADMIN", "SUPER_ADMIN"].includes(moderator.role)) {
    throw new ServiceError(403, "FORBIDDEN", "Moderators cannot act on administrators' content. Escalate to an administrator.");
  }
  const status = { HIDE: "HIDDEN", REMOVE: "REMOVED", RESTORE: "PUBLISHED" } as const;
  if (target && action !== "DISMISS") {
    if (action === "WARN") {
      await prisma.warning.create({ data: { userId: target.authorId, moderatorId: moderator.id, reason: (note ?? "Community guidelines reminder").slice(0, 300) } });
      await notify(target.authorId, { type: "MODERATION", title: "A moderator sent you a warning", body: (note ?? "Please review the community guidelines.").slice(0, 300), href: "/community" });
    } else if (report.targetType === "POST") {
      await prisma.post.update({ where: { id: report.targetId }, data: { status: status[action] } });
    } else {
      await prisma.reply.update({ where: { id: report.targetId }, data: { status: status[action] } });
    }
  }
  await prisma.report.update({ where: { id: reportId }, data: { status: action === "DISMISS" ? "DISMISSED" : "ACTIONED", action: action === "DISMISS" ? null : action, note: note?.slice(0, 300) ?? null, handledById: moderator.id, handledAt: new Date() } });
  await audit(moderator.id, `moderation.${action.toLowerCase()}`, report.targetType.toLowerCase(), report.targetId, `${action} on ${report.targetType.toLowerCase()} via report ${reportId}`, { reason: report.reason });
}

// ---------------------------------------------------------------- study groups

export async function listGroups(viewer: Viewer | null) {
  const mine = viewer ? (await prisma.groupMember.findMany({ where: { userId: viewer.id }, select: { groupId: true } })).map((m) => m.groupId) : [];
  const rows = await prisma.studyGroup.findMany({
    where: { OR: [{ visibility: "PUBLIC" }, { id: { in: mine } }] }, orderBy: { createdAt: "desc" }, take: 50,
    select: { id: true, name: true, description: true, visibility: true, _count: { select: { members: true } } },
  });
  return rows.map(({ _count, ...g }) => ({ ...g, members: _count.members, isMember: mine.includes(g.id) }));
}

export async function getGroup(id: string, viewer: Viewer | null) {
  const g = await prisma.studyGroup.findUnique({ where: { id }, include: { _count: { select: { members: true } }, members: { take: 50, select: { role: true, user: { select: { id: true, username: true, name: true, profileVisibility: true } } } } } });
  const member = await membership(viewer?.id, id);
  // A private group does not exist as far as outsiders can tell.
  if (!g || (g.visibility === "PRIVATE" && !member && !isMod(viewer))) throw new ServiceError(404, "NOT_FOUND", "Group not found.");
  return {
    id: g.id, name: g.name, description: g.description, visibility: g.visibility, memberCount: g._count.members, isMember: member, isOwner: g.ownerId === viewer?.id,
    members: member || isMod(viewer) ? g.members.map((m) => ({ name: displayAuthor(m.user), role: m.role })) : [],
  };
}

export async function createGroup(user: Viewer, input: { name: string; description: string; visibility: "PUBLIC" | "PRIVATE" }) {
  if ((await prisma.studyGroup.count({ where: { ownerId: user.id } })) >= 10) throw new ServiceError(409, "GROUP_LIMIT", "You can own up to 10 groups.");
  await spamGuard(user.id, { body: `${input.name} ${input.description}` });
  const g = await prisma.studyGroup.create({ data: { name: input.name.trim(), description: input.description.trim(), visibility: input.visibility, ownerId: user.id, members: { create: { userId: user.id, role: "OWNER" } } } });
  return { id: g.id };
}

export async function joinGroup(user: Viewer, id: string) {
  const g = await prisma.studyGroup.findUnique({ where: { id }, select: { visibility: true } });
  if (!g || g.visibility === "PRIVATE") throw new ServiceError(404, "NOT_FOUND", "Group not found."); // private groups are invite-only
  await prisma.groupMember.createMany({ data: [{ groupId: id, userId: user.id }], skipDuplicates: true });
}

export async function inviteToGroup(owner: Viewer, id: string, username: string) {
  const g = await prisma.studyGroup.findUnique({ where: { id }, select: { ownerId: true, name: true } });
  if (!g || g.ownerId !== owner.id) throw new ServiceError(g ? 403 : 404, g ? "FORBIDDEN" : "NOT_FOUND", g ? "Only the group owner can add members." : "Group not found.");
  const u = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" }, suspendedAt: null }, select: { id: true } });
  if (!u) throw new ServiceError(404, "NOT_FOUND", "No user with that username.");
  await prisma.groupMember.createMany({ data: [{ groupId: id, userId: u.id }], skipDuplicates: true });
  await notify(u.id, { type: "SYSTEM", title: `You were added to ${g.name}`, body: "Open the group to see its discussions.", href: `/community/groups/${id}` });
}

export async function leaveGroup(user: Viewer, id: string) {
  const g = await prisma.studyGroup.findUnique({ where: { id }, select: { ownerId: true } });
  if (g?.ownerId === user.id) throw new ServiceError(409, "OWNER_CANNOT_LEAVE", "The owner cannot leave the group.");
  await prisma.groupMember.deleteMany({ where: { groupId: id, userId: user.id } });
}
