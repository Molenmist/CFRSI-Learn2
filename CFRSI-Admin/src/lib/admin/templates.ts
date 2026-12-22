import type { Entity } from "@/lib/admin/content";

/** Starting points for the JSON editor. Every field here is validated by the matching schema on save. */
export const TEMPLATES: Record<Entity, unknown> = {
  course: { slug: "my-course", title: "My course", description: "What learners will be able to do.", category: "Programming", level: "Beginner", published: false },
  lesson: { courseSlug: "my-course", moduleTitle: "Getting started", slug: "first-lesson", title: "First lesson", content: "# First lesson\n\nWrite Markdown here.", position: 1 },
  quiz: { slug: "my-quiz", title: "My quiz", description: "A short check.", topic: "Programming", kind: "QUIZ", timeLimitSec: null, passMarkPercent: 70, maxAttempts: null, shuffleQuestions: true, published: false,
    questions: [{ type: "MULTIPLE_CHOICE", prompt: "Which keyword declares a constant?", options: ["var", "let", "const"], answer: 2, explanation: "const declares a constant binding.", section: null, skill: null, points: 1 }] },
  project: { slug: "my-project", title: "My project", summary: "Build a small thing.", requirements: "## Requirements\n\n- ...", objectives: ["Practise X"], milestones: [{ title: "Plan", description: "Sketch the design." }], criteria: [{ text: "It runs without errors." }], rubric: [{ name: "Correctness", maxPoints: 10, description: "Meets the requirements." }], starterFiles: [{ name: "README.md", content: "# Start here" }], status: "DRAFT" },
  doc: { technology: "javascript", slug: "my-entry", title: "My entry", definition: "One sentence.", syntax: "syntax()", explanation: "Explain it.", parameters: [{ name: "arg", description: "What it is." }], returns: null, examples: [{ title: "Basic", language: "javascript", code: "console.log(1)", explanation: "Prints 1." }], commonMistakes: [], related: [], tags: [], published: false },
  problem: { slug: "my-problem", title: "My problem", description: "Statement in Markdown.", difficulty: "EASY", category: "FOUNDATIONS", tags: [], inputFormat: "One integer.", outputFormat: "One integer.", constraints: "- 1 <= n <= 100", samples: [{ input: "2\n", output: "4\n", explanation: "2 doubled." }], hints: [], editorial: null, timeComplexity: null, spaceComplexity: null, timeLimitMs: 2000, memoryLimitMb: 256, relatedSlugs: [], published: false,
    starters: { python: "n = int(input())\nprint(n)\n" }, tests: [{ input: "2\n", expected: "4\n", isPublic: true }, { input: "50\n", expected: "100\n", isPublic: false }] },
  contest: { slug: "my-contest", title: "My contest", description: "Rules and schedule.", startsAt: "2030-01-01T10:00:00.000Z", endsAt: "2030-01-01T12:00:00.000Z", penaltyMinutes: 20, published: false, problems: ["two-sum"] },
};
export const ENTITY_LABEL: Record<Entity, string> = { course: "Courses", lesson: "Lessons", quiz: "Quizzes and assessments", project: "Projects", doc: "Reference entries", problem: "Problems (with tests)", contest: "Contests" };
