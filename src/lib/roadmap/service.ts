import { prisma } from "@/lib/prisma";
import { lockedProblemIds } from "@/lib/problems";
import { moduleProgress, topicProgress, type DoneSets, type Progress, type TopicItems } from "@/lib/roadmap/progress";

export interface RoadmapTopicView {
  slug: string;
  title: string;
  summary: string;
  progress: Progress;
  lessons: { id: string; title: string; href: string; done: boolean }[];
  exercises: { id: string; title: string; href: string; done: boolean }[];
  problems: { id: string; title: string; href: string; difficulty: string; done: boolean }[];
}
export interface RoadmapModuleView {
  slug: string;
  title: string;
  description: string;
  progress: Progress;
  topics: RoadmapTopicView[];
}

export async function getRoadmap(userId: string | null): Promise<RoadmapModuleView[]> {
  const locked = new Set(await lockedProblemIds());
  const modules = await prisma.roadmapModule.findMany({
    orderBy: { position: "asc" },
    include: {
      topics: {
        orderBy: { position: "asc" },
        include: {
          lessons: { orderBy: { position: "asc" }, include: { lesson: { select: { id: true, title: true, slug: true, module: { select: { course: { select: { slug: true, published: true } } } } } } } },
          exercises: { orderBy: { position: "asc" }, include: { exercise: { select: { id: true, title: true, slug: true, published: true } } } },
          problems: { orderBy: { position: "asc" }, include: { problem: { select: { id: true, title: true, slug: true, difficulty: true, published: true } } } },
        },
      },
    },
  });

  const done: DoneSets = { lessons: new Set(), exercises: new Set(), problems: new Set() };
  if (userId) {
    const [lp, ea, sub] = await Promise.all([
      prisma.lessonProgress.findMany({ where: { userId, completed: true }, select: { lessonId: true } }),
      prisma.exerciseAttempt.findMany({ where: { userId, OR: [{ correct: true }, { selfChecked: true }] }, select: { exerciseId: true } }),
      prisma.submission.findMany({ where: { userId, status: "ACCEPTED" }, select: { problemId: true }, distinct: ["problemId"] }),
    ]);
    lp.forEach((r) => done.lessons.add(r.lessonId));
    ea.forEach((r) => done.exercises.add(r.exerciseId));
    sub.forEach((r) => done.problems.add(r.problemId));
  }

  return modules.map((m) => {
    const items: TopicItems[] = [];
    const topics = m.topics.map((t) => {
      const lessons = t.lessons.filter((l) => l.lesson.module.course.published).map((l) => ({ id: l.lesson.id, title: l.lesson.title, href: `/learn/${l.lesson.module.course.slug}/${l.lesson.slug}`, done: done.lessons.has(l.lesson.id) }));
      const exercises = t.exercises.filter((e) => e.exercise.published).map((e) => ({ id: e.exercise.id, title: e.exercise.title, href: `/exercises/${e.exercise.slug}`, done: done.exercises.has(e.exercise.id) }));
      const problems = t.problems.filter((p) => p.problem.published && !locked.has(p.problem.id)).map((p) => ({ id: p.problem.id, title: p.problem.title, href: `/practice/${p.problem.slug}`, difficulty: p.problem.difficulty, done: done.problems.has(p.problem.id) }));
      const topicItems: TopicItems = { topicId: t.id, lessonIds: lessons.map((x) => x.id), exerciseIds: exercises.map((x) => x.id), problemIds: problems.map((x) => x.id) };
      items.push(topicItems);
      return { slug: t.slug, title: t.title, summary: t.summary, progress: topicProgress(topicItems, done), lessons, exercises, problems };
    });
    return { slug: m.slug, title: m.title, description: m.description, progress: moduleProgress(items, done), topics };
  });
}
