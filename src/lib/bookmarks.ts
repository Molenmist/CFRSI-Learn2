import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { getCatalogLesson } from "@/content/catalog";

/** BUILTIN = an interactive lesson from src/content (not a row in the Lesson table); itemId is its slug. */
export type BookmarkType = "LESSON" | "DOC" | "BUILTIN";

async function assertTarget(itemType: BookmarkType, itemId: string) {
  if (itemType === "BUILTIN") {
    if (!getCatalogLesson(itemId)) throw new ServiceError(404, "NOT_FOUND", "Lesson not found.");
  } else if (itemType === "LESSON") {
    const lesson = await prisma.lesson.findFirst({ where: { id: itemId, module: { course: { published: true } } }, select: { id: true } });
    if (!lesson) throw new ServiceError(404, "NOT_FOUND", "Lesson not found.");
  } else {
    const doc = await prisma.docEntry.findFirst({ where: { id: itemId, published: true }, select: { id: true } });
    if (!doc) throw new ServiceError(404, "NOT_FOUND", "Reference entry not found.");
  }
}

export async function addBookmark(userId: string, itemType: BookmarkType, itemId: string) {
  await assertTarget(itemType, itemId);
  const count = await prisma.bookmark.count({ where: { userId } });
  if (count >= 500) throw new ServiceError(409, "BOOKMARK_LIMIT", "You have reached the bookmark limit (500).");
  await prisma.bookmark.upsert({
    where: { userId_itemType_itemId: { userId, itemType, itemId } },
    update: {},
    create: { userId, itemType, itemId },
  });
}

export async function removeBookmark(userId: string, itemType: BookmarkType, itemId: string) {
  await prisma.bookmark.deleteMany({ where: { userId, itemType, itemId } });
}

export async function isBookmarked(userId: string, itemType: BookmarkType, itemId: string): Promise<boolean> {
  return (await prisma.bookmark.count({ where: { userId, itemType, itemId } })) > 0;
}

export interface BookmarkView {
  itemType: BookmarkType;
  itemId: string;
  title: string;
  href: string;
  subtitle: string;
  createdAt: Date;
}

/** Resolves bookmarks to titles and links. Items that were unpublished or deleted are skipped. */
export async function listBookmarks(userId: string): Promise<BookmarkView[]> {
  const rows = await prisma.bookmark.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 });
  const lessonIds = rows.filter((r) => r.itemType === "LESSON").map((r) => r.itemId);
  const docIds = rows.filter((r) => r.itemType === "DOC").map((r) => r.itemId);
  const [lessons, docs] = await Promise.all([
    lessonIds.length
      ? prisma.lesson.findMany({
          where: { id: { in: lessonIds }, module: { course: { published: true } } },
          select: { id: true, slug: true, title: true, module: { select: { course: { select: { slug: true, title: true } } } } },
        })
      : Promise.resolve([]),
    docIds.length
      ? prisma.docEntry.findMany({ where: { id: { in: docIds }, published: true }, select: { id: true, technology: true, slug: true, title: true } })
      : Promise.resolve([]),
  ]);
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const docMap = new Map(docs.map((d) => [d.id, d]));
  const out: BookmarkView[] = [];
  for (const r of rows) {
    if (r.itemType === "BUILTIN") {
      const b = getCatalogLesson(r.itemId);
      if (b) out.push({ itemType: "BUILTIN", itemId: r.itemId, title: b.title, subtitle: `Interactive lesson · ${b.group}`, href: b.href, createdAt: r.createdAt });
    } else if (r.itemType === "LESSON") {
      const l = lessonMap.get(r.itemId);
      if (l) out.push({ itemType: "LESSON", itemId: r.itemId, title: l.title, subtitle: l.module.course.title, href: `/learn/${l.module.course.slug}/${l.slug}`, createdAt: r.createdAt });
    } else if (r.itemType === "DOC") {
      const d = docMap.get(r.itemId);
      if (d) out.push({ itemType: "DOC", itemId: r.itemId, title: d.title, subtitle: `Reference · ${d.technology}`, href: `/reference/${d.technology}/${d.slug}`, createdAt: r.createdAt });
    }
  }
  return out;
}
