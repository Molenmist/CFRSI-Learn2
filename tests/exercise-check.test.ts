import { describe, expect, it } from "vitest";
import { checkExercise, normalizeCode } from "@/lib/exercises/check";

describe("normalizeCode", () => {
  it("ignores spacing around operators and punctuation", () => {
    expect(normalizeCode("let  x = a + 1 ;")).toBe(normalizeCode("let x=a+1;"));
  });
  it("keeps spaces between words", () => {
    expect(normalizeCode("return   x")).toBe("return x");
  });
});

describe("checkExercise", () => {
  it("accepts any listed variant for each blank", () => {
    const r = checkExercise("FILL_CODE", [["const"], ["=>", "=> "]], ["const", "=>"]);
    expect(r?.correct).toBe(true);
  });
  it("reports which blanks are wrong", () => {
    const r = checkExercise("FILL_CODE", [["a"], ["b"]], ["a", "x"]);
    expect(r).toEqual({ correct: false, perField: [true, false] });
  });
  it("rejects blank input", () => {
    expect(checkExercise("FILL_CODE", [["a"]], ["  "])?.correct).toBe(false);
  });
  it("output prediction ignores trailing whitespace but is case sensitive", () => {
    expect(checkExercise("PREDICT_OUTPUT", [["Hi\n2"]], ["Hi \n2\n"])?.correct).toBe(true);
    expect(checkExercise("PREDICT_OUTPUT", [["Hi"]], ["hi"])?.correct).toBe(false);
  });
  it("returns null for malformed stored answers or a wrong number of values", () => {
    expect(checkExercise("FILL_CODE", null, ["a"])).toBeNull();
    expect(checkExercise("FILL_CODE", [["a"], ["b"]], ["a"])).toBeNull();
    expect(checkExercise("FILL_CODE", [[1]], ["a"])).toBeNull();
  });
});
