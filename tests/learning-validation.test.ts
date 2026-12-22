import { describe, expect, it } from "vitest";
import { bookmarkSchema, docSearchSchema, exerciseCheckSchema, submitAnswersSchema } from "@/lib/validation/learning";
import { runSchema, problemListSchema } from "@/lib/validation/practice";

describe("quiz answers schema", () => {
  it("accepts numbers, booleans and strings", () => {
    expect(submitAnswersSchema.safeParse({ answers: { a: 1, b: true, c: "text" } }).success).toBe(true);
  });
  it("rejects objects, negative indexes, oversized text and unknown keys", () => {
    expect(submitAnswersSchema.safeParse({ answers: { a: { x: 1 } } }).success).toBe(false);
    expect(submitAnswersSchema.safeParse({ answers: { a: -1 } }).success).toBe(false);
    expect(submitAnswersSchema.safeParse({ answers: { a: "x".repeat(2001) } }).success).toBe(false);
    expect(submitAnswersSchema.safeParse({ answers: {}, score: 100 }).success).toBe(false);
  });
  it("does not accept a client-supplied score", () => {
    expect(submitAnswersSchema.safeParse({ answers: { a: 1 }, scorePercent: 100 }).success).toBe(false);
  });
});

describe("exercise and bookmark schemas", () => {
  it("defaults the exercise action to check", () => {
    expect(exerciseCheckSchema.parse({ values: ["x"] }).action).toBe("check");
  });
  it("rejects unknown actions and too many values", () => {
    expect(exerciseCheckSchema.safeParse({ action: "cheat" }).success).toBe(false);
    expect(exerciseCheckSchema.safeParse({ values: Array(21).fill("a") }).success).toBe(false);
  });
  it("only allows known bookmark types", () => {
    expect(bookmarkSchema.safeParse({ itemType: "LESSON", itemId: "x" }).success).toBe(true);
    expect(bookmarkSchema.safeParse({ itemType: "USER", itemId: "x" }).success).toBe(false);
  });
});

describe("doc search and problem schemas", () => {
  it("coerces paging and lowercases tags", () => {
    const q = docSearchSchema.parse({ page: "2", tag: "FlexBox" });
    expect(q.page).toBe(2);
    expect(q.tag).toBe("flexbox");
  });
  it("rejects out-of-range paging", () => {
    expect(docSearchSchema.safeParse({ page: "0" }).success).toBe(false);
    expect(problemListSchema.safeParse({ pageSize: "500" }).success).toBe(false);
  });
  it("limits source size and languages", () => {
    expect(runSchema.safeParse({ language: "python", source: "print(1)" }).success).toBe(true);
    expect(runSchema.safeParse({ language: "cobol", source: "x" }).success).toBe(false);
    expect(runSchema.safeParse({ language: "python", source: "x".repeat(65 * 1024) }).success).toBe(false);
    expect(runSchema.safeParse({ language: "python", source: "" }).success).toBe(false);
  });
});
