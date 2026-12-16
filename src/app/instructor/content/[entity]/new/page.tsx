import { pagePermission } from "@/lib/page-auth";
import { ContentEditView } from "@/components/content-views";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ entity: string }> }) {
  const viewer = await pagePermission("instructor.courses");
  return <ContentEditView base="/instructor/content" entity={(await params).entity} id={null} viewer={viewer} />;
}
