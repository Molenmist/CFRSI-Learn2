import { pageUser } from "@/lib/page-auth";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  await pageUser();
  const { group } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">New post</h1>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <FormPost url="/api/community/posts" submitLabel="Post" redirectTo="/community/{id}" extra={group ? { groupId: group } : undefined}
          fields={[
            { name: "kind", label: "Type", type: "select", defaultValue: "QUESTION", options: [{ value: "QUESTION", label: "Question (people can answer)" }, { value: "DISCUSSION", label: "Discussion" }] },
            { name: "title", label: "Title", type: "text", required: true, max: 200 },
            { name: "body", label: "Details", type: "textarea", required: true, max: 20000, help: "Mention people with @username. Links are limited on new accounts." },
            { name: "tags", label: "Tags (comma separated, up to 5)", type: "tags", placeholder: "javascript, arrays" },
          ]} />
      </div>
    </div>
  );
}
