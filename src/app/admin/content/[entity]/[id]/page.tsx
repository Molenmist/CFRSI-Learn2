import { pagePermission } from "@/lib/page-auth";
import { ContentEditView } from "@/components/content-views";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ entity: string; id: string }> }) {
  const viewer = await pagePermission("content.manage");
  const { entity, id } = await params;
  return <ContentEditView base="/admin/content" entity={entity} id={id} viewer={viewer} />;
}
