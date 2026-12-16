import { pagePermission } from "@/lib/page-auth";
import { ContentListView } from "@/components/content-views";
export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }: { params: Promise<{ entity: string }>; searchParams: Promise<{ page?: string }> }) {
  const viewer = await pagePermission("instructor.courses");
  const page = Math.min(Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1), 1000);
  return <ContentListView base="/instructor/content" entity={(await params).entity} viewer={viewer} page={page} />;
}
