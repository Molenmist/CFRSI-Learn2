import { pagePermission } from "@/lib/page-auth";
import { ContentIndexView } from "@/components/content-views";
export const dynamic = "force-dynamic";
export default async function Page() { return <ContentIndexView base="/instructor/content" viewer={await pagePermission("instructor.courses")} />; }
