import { LESSONS_A } from "./lessons-a";
import { LESSONS_B } from "./lessons-b";
import { SD_GROUPS, type SdLesson } from "./types";

export * from "./types";
export const SD_LESSONS: SdLesson[] = [...LESSONS_A, ...LESSONS_B].sort((a, b) => SD_GROUPS.indexOf(a.group) - SD_GROUPS.indexOf(b.group));
export const getSdLesson = (slug: string) => SD_LESSONS.find((l) => l.slug === slug);
export const SD_LESSON_GROUPS = SD_GROUPS.map((g) => ({ group: g, lessons: SD_LESSONS.filter((l) => l.group === g) }));
