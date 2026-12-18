import { LessonRoute } from "../../_components/LessonRoute";
import { SD_COURSE } from "../../_lib/sd/course";
import { SD_LESSONS } from "../../_lib/sd/lessons";

export default async function Page({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  return <LessonRoute course={SD_COURSE} lessons={SD_LESSONS} slug={lesson} />;
}
