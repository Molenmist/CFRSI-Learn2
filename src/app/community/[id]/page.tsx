import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getThread } from "@/lib/community/service";
import { ServiceError } from "@/lib/service-error";
import { can } from "@/lib/permissions";
import { ActionButton, FormPost, SelectAction, VoteButtons } from "@/components/forms";

export const dynamic = "force-dynamic";
const REASONS = [{ value: "SPAM", label: "Spam" }, { value: "ABUSE", label: "Abusive" }, { value: "OFFTOPIC", label: "Off topic" }, { value: "OTHER", label: "Other" }];

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  let t;
  try { t = await getThread(id, user); } catch (e) { if (e instanceof ServiceError && e.status === 404) notFound(); throw e; }
  const { post, replies } = t;
  const answers = replies.filter((r) => r.kind === "ANSWER").sort((a, b) => Number(b.id === post.acceptedReplyId) - Number(a.id === post.acceptedReplyId) || b.score - a.score);
  const commentsOf = (parent: string | null) => replies.filter((r) => r.kind === "COMMENT" && r.parentId === parent);
  const isAuthor = user?.id === post.authorId;
  const mod = !!user && can(user.role, "moderation.act");

  const Comments = ({ parent }: { parent: string | null }) => (
    <ul className="mt-2 space-y-2 border-l-2 border-slate-100 pl-4">
      {commentsOf(parent).map((c) => (
        <li key={c.id} className="text-sm"><span className="text-slate-800">{c.body}</span> <span className="text-xs text-slate-500">· {c.author} {c.status !== "PUBLISHED" && `(${c.status.toLowerCase()})`}</span>
          <span className="ml-2 inline-flex items-center gap-2 align-middle"><VoteButtons targetType="REPLY" targetId={c.id} score={c.score} myVote={c.myVote} />
            {user && user.id !== c.authorId && <SelectAction url="/api/community/report" field="reason" options={REASONS} extra={{ targetType: "REPLY", targetId: c.id }} label="Report" />}</span>
          {user && !c.parentId && <details className="mt-1"><summary className="cursor-pointer text-xs text-[#176b54]">Reply</summary><div className="mt-2"><FormPost url={`/api/community/posts/${post.id}/replies`} extra={{ kind: "COMMENT", parentId: c.id }} fields={[{ name: "body", label: "Your reply", type: "textarea", required: true, max: 10000 }]} submitLabel="Reply" resetOnSuccess /></div></details>}
          {!c.parentId && <Comments parent={c.id} />}
        </li>
      ))}
    </ul>
  );

  return (
    <article className="space-y-6">
      <Link href={post.group ? `/community/groups/${post.group.id}` : "/community"} className="text-xs font-bold text-[#176b54]">← {post.group ? post.group.name : "Community"}</Link>
      <header className="space-y-2 rounded-2xl border border-slate-200 bg-white p-6">
        {post.status !== "PUBLISHED" && <p role="status" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">This post is {post.status.toLowerCase()}{isAuthor && post.status === "HIDDEN" ? " by a moderator. Only you and moderators can see it." : "."}</p>}
        <h1 className="text-2xl font-bold">{post.title}</h1>
        <p className="text-xs text-slate-500">{post.kind === "QUESTION" ? "Question" : "Discussion"} by {post.author} · {post.createdAt.toLocaleDateString("en-GB", { timeZone: "UTC" })}</p>
        <div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{post.body}</ReactMarkdown></div>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <VoteButtons targetType="POST" targetId={post.id} score={post.score} myVote={post.myVote} />
          {post.tags.map((tag) => <span key={tag.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs"><Link href={`/community?tag=${tag.name}`}>#{tag.name}</Link>{user && <ActionButton url="/api/community/follow" method={t.followedTagIds.includes(tag.id) ? "DELETE" : "POST"} body={{ targetType: "TAG", targetId: tag.id }} label={t.followedTagIds.includes(tag.id) ? "Unfollow" : "Follow"} />}</span>)}
          {user && <ActionButton url="/api/community/save" method={t.saved ? "DELETE" : "POST"} body={{ postId: post.id }} label={t.saved ? "★ Saved" : "☆ Save"} />}
          {user && !isAuthor && <ActionButton url="/api/community/follow" method={t.followingAuthor ? "DELETE" : "POST"} body={{ targetType: "USER", targetId: post.authorId }} label={t.followingAuthor ? `Unfollow ${post.author}` : `Follow ${post.author}`} />}
          {user && !isAuthor && <SelectAction url="/api/community/report" field="reason" options={REASONS} extra={{ targetType: "POST", targetId: post.id }} label="Report" />}
          {mod && <Link href="/admin/moderation" className="text-xs font-semibold text-red-700">Moderation queue</Link>}
        </div>
        <Comments parent={null} />
        {user && post.status === "PUBLISHED" && <details><summary className="cursor-pointer text-xs font-semibold text-[#176b54]">Add a comment</summary><div className="mt-2"><FormPost url={`/api/community/posts/${post.id}/replies`} extra={{ kind: "COMMENT" }} fields={[{ name: "body", label: "Comment", type: "textarea", required: true, max: 10000 }]} submitLabel="Comment" resetOnSuccess /></div></details>}
      </header>

      {post.kind === "QUESTION" && (
        <section aria-labelledby="answers" className="space-y-4">
          <h2 id="answers" className="text-lg font-bold">{answers.length} answer{answers.length === 1 ? "" : "s"}</h2>
          {answers.map((a) => (
            <div key={a.id} className={`rounded-2xl border bg-white p-5 ${a.id === post.acceptedReplyId ? "border-emerald-300" : "border-slate-200"}`}>
              {a.id === post.acceptedReplyId && <p className="mb-2 text-xs font-bold text-[#176b54]">✓ Accepted answer</p>}
              <div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{a.body}</ReactMarkdown></div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500"><span>{a.author}</span><VoteButtons targetType="REPLY" targetId={a.id} score={a.score} myVote={a.myVote} />
                {isAuthor && a.id !== post.acceptedReplyId && <ActionButton url={`/api/community/posts/${post.id}/accept`} body={{ replyId: a.id }} label="Accept answer" tone="primary" />}
                {user && user.id !== a.authorId && <SelectAction url="/api/community/report" field="reason" options={REASONS} extra={{ targetType: "REPLY", targetId: a.id }} label="Report" />}</div>
              <Comments parent={a.id} />
              {user && <details className="mt-2"><summary className="cursor-pointer text-xs text-[#176b54]">Comment on this answer</summary><div className="mt-2"><FormPost url={`/api/community/posts/${post.id}/replies`} extra={{ kind: "COMMENT", parentId: a.id }} fields={[{ name: "body", label: "Comment", type: "textarea", required: true, max: 10000 }]} submitLabel="Comment" resetOnSuccess /></div></details>}
            </div>
          ))}
          {user && post.status === "PUBLISHED" ? <div className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 text-sm font-bold">Your answer</h3><FormPost url={`/api/community/posts/${post.id}/replies`} extra={{ kind: "ANSWER" }} fields={[{ name: "body", label: "Answer", type: "textarea", required: true, max: 10000 }]} submitLabel="Post answer" resetOnSuccess /></div>
            : !user && <p className="text-sm text-slate-600"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to answer.</p>}
        </section>
      )}
    </article>
  );
}
