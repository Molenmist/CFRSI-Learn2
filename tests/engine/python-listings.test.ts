import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { BUBBLE_LISTING, SELECTION_LISTING, INSERTION_LISTING, MERGE_LISTING, QUICK_LISTING, HEAP_LISTING } from "@/engine/execution/sorting.listings";
import { BINARY_LISTING, LINEAR_LISTING } from "@/engine/execution/searching";

const py = spawnSync("python3", ["--version"]);
const has = py.status === 0;
const run = (code: string, call: string) => JSON.parse(spawnSync("python3", ["-c", `import json\n${code}\nprint(json.dumps(${call}))`], { encoding: "utf8" }).stdout);

describe.skipIf(!has)("displayed Python examples execute correctly", () => {
  const data = [5, 2, 9, 1, 5, 6, -3, 0];
  const sorted = [...data].sort((a, b) => a - b);
  it.each([
    ["bubble_sort", BUBBLE_LISTING], ["selection_sort", SELECTION_LISTING], ["insertion_sort", INSERTION_LISTING],
    ["merge_sort", MERGE_LISTING], ["quick_sort", QUICK_LISTING], ["heap_sort", HEAP_LISTING],
  ] as const)("%s", (fn, l) => {
    expect(run(l.python.code, `${fn}(${JSON.stringify(data)})`)).toEqual(sorted);
    expect(run(l.python.code, `${fn}([])`)).toEqual([]);
  });
  it("searches", () => {
    expect(run(LINEAR_LISTING.python.code, "linear_search([4,7,9], 9)")).toBe(2);
    expect(run(BINARY_LISTING.python.code, "binary_search([1,3,5,7,9], 7)")).toBe(3);
    expect(run(BINARY_LISTING.python.code, "binary_search([1,3,5,7,9], 4)")).toBe(-1);
  });
});
