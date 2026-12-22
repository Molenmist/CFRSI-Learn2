import { describe, expect, it } from "vitest";
import { moduleProgress, topicProgress, validateRoadmap, type DoneSets, type TopicItems } from "@/lib/roadmap/progress";

const none = (): DoneSets => ({ lessons: new Set(), exercises: new Set(), problems: new Set() });
const t1: TopicItems = { topicId: "t1", lessonIds: ["l1"], exerciseIds: ["e1"], problemIds: ["p1", "p2"] };
const t2: TopicItems = { topicId: "t2", lessonIds: ["l2"], exerciseIds: [], problemIds: [] };

describe("roadmap progress", () => {
  it("is 0% with nothing done", () => {
    expect(topicProgress(t1, none())).toEqual({ done: 0, total: 4, percent: 0 });
  });
  it("counts lessons, exercises and problems together", () => {
    const d = none();
    d.lessons.add("l1");
    d.problems.add("p1");
    expect(topicProgress(t1, d)).toEqual({ done: 2, total: 4, percent: 50 });
  });
  it("ignores completed items that belong to other topics", () => {
    const d = none();
    d.lessons.add("other");
    expect(topicProgress(t1, d).done).toBe(0);
  });
  it("handles empty topics without dividing by zero", () => {
    expect(topicProgress({ topicId: "x", lessonIds: [], exerciseIds: [], problemIds: [] }, none()).percent).toBe(0);
  });
  it("module progress sums items instead of averaging percentages", () => {
    const d = none();
    d.lessons.add("l2"); // t2 is 100%, t1 is 0%
    const p = moduleProgress([t1, t2], d);
    expect(p).toEqual({ done: 1, total: 5, percent: 20 });
  });
});

describe("validateRoadmap", () => {
  it("passes a module with a lesson, an exercise and a problem somewhere in its topics", () => {
    expect(validateRoadmap([{ slug: "m", topics: [t1] }])).toEqual([]);
  });
  it("reports every missing kind", () => {
    expect(validateRoadmap([{ slug: "m", topics: [t2] }])).toEqual(["m: no exercise", "m: no problem"]);
    expect(validateRoadmap([{ slug: "n", topics: [] }])).toHaveLength(3);
  });
});
