import { notFound } from "next/navigation";
import type { Course, Lesson } from "../_lib/types";
import { LessonView } from "./LessonView";

export function LessonRoute({ course, lessons, slug }: { course: Course; lessons: Record<string, Lesson>; slug: string }) {
  const flat = course.modules.flatMap((m) => m.lessons);
  const i = flat.findIndex((l) => l.slug === slug);
  if (i === -1) notFound();
  return <LessonView course={course} meta={flat[i]} lesson={lessons[slug] ?? null} prev={flat[i - 1] ?? null} next={flat[i + 1] ?? null} />;
}
