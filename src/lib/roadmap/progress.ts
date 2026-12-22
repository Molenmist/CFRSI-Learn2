export interface TopicItems {
  topicId: string;
  lessonIds: string[];
  exerciseIds: string[];
  problemIds: string[];
}

export interface DoneSets {
  lessons: Set<string>;
  exercises: Set<string>;
  problems: Set<string>;
}

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

function toProgress(done: number, total: number): Progress {
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function topicProgress(topic: TopicItems, d: DoneSets): Progress {
  const done =
    topic.lessonIds.filter((id) => d.lessons.has(id)).length +
    topic.exerciseIds.filter((id) => d.exercises.has(id)).length +
    topic.problemIds.filter((id) => d.problems.has(id)).length;
  return toProgress(done, topic.lessonIds.length + topic.exerciseIds.length + topic.problemIds.length);
}

/** Module progress is the sum over its topics, not an average of percentages, so large topics weigh more. */
export function moduleProgress(topics: TopicItems[], d: DoneSets): Progress {
  let done = 0;
  let total = 0;
  for (const t of topics) {
    const p = topicProgress(t, d);
    done += p.done;
    total += p.total;
  }
  return toProgress(done, total);
}

/** Each module must link at least one lesson, one exercise and one problem through its topics. */
export function validateRoadmap(modules: { slug: string; topics: TopicItems[] }[]): string[] {
  const errors: string[] = [];
  for (const m of modules) {
    if (!m.topics.some((t) => t.lessonIds.length > 0)) errors.push(`${m.slug}: no lesson`);
    if (!m.topics.some((t) => t.exerciseIds.length > 0)) errors.push(`${m.slug}: no exercise`);
    if (!m.topics.some((t) => t.problemIds.length > 0)) errors.push(`${m.slug}: no problem`);
  }
  return errors;
}
