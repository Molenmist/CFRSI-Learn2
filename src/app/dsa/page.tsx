import { LessonRoute } from "../_components/LessonRoute";
import { DSA_COURSE } from "../_lib/dsa/course";
import { DSA_LESSONS } from "../_lib/dsa/lessons";

// Next 15: params is a Promise. On Next 14 use { params: { lesson: string } } and drop the await.
export default async function Page({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  return <LessonRoute course={DSA_COURSE} lessons={DSA_LESSONS} slug={lesson} />;
}
