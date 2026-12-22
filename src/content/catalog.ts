import { ALGORITHM_LESSONS } from "@/content/dsa/algorithms";
import { SD_LESSONS } from "@/content/system-design";

export type Track = "dsa" | "system-design";
export interface CatalogLesson { slug: string; title: string; summary: string; track: Track; group: string; href: string }

/** Every built-in interactive lesson, in course order. Progress, bookmarks and the dashboard all use this one list. */
export const CATALOG: CatalogLesson[] = [
  ...ALGORITHM_LESSONS.map((l): CatalogLesson => ({ slug: l.slug, title: l.title, summary: l.summary, track: "dsa", group: l.group, href: `/dsa/${l.slug}` })),
  ...SD_LESSONS.map((l): CatalogLesson => ({ slug: l.slug, title: l.title, summary: l.summary, track: "system-design", group: l.group, href: `/system-design/${l.slug}` })),
];
export const getCatalogLesson = (slug: string) => CATALOG.find((l) => l.slug === slug);
export const catalogSlugs = (track?: Track) => CATALOG.filter((l) => !track || l.track === track).map((l) => l.slug);
