import { describe, expect, it } from "vitest";
import { paginate, parseSearchTerms, rankDocs, scoreDoc, type SearchableDoc } from "@/lib/docs/search";

const doc = (over: Partial<SearchableDoc>): SearchableDoc => ({
  technology: "css",
  slug: "x",
  title: "X",
  definition: "",
  explanation: "",
  tags: [],
  ...over,
});

const docs = [
  doc({ slug: "flex", title: "display: flex", definition: "Creates a flex container", tags: ["layout", "flexbox"] }),
  doc({ slug: "grid", title: "display: grid", definition: "Creates a grid container", tags: ["layout", "grid"] }),
  doc({ technology: "javascript", slug: "map", title: "Array.prototype.map", definition: "Transforms every element", tags: ["array"] }),
];

describe("parseSearchTerms", () => {
  it("returns nothing for empty or whitespace input", () => {
    expect(parseSearchTerms("")).toEqual([]);
    expect(parseSearchTerms("   ")).toEqual([]);
    expect(parseSearchTerms(null)).toEqual([]);
  });
  it("lowercases, de-duplicates and caps the term count", () => {
    expect(parseSearchTerms("Flex FLEX grid")).toEqual(["flex", "grid"]);
    expect(parseSearchTerms("a b c d e f g h")).toHaveLength(6);
  });
});

describe("rankDocs", () => {
  it("empty query returns every entry alphabetically (empty search is not an error)", () => {
    expect(rankDocs(docs, []).map((d) => d.slug)).toEqual(["map", "flex", "grid"]);
  });
  it("populated query returns only matches, best first", () => {
    const r = rankDocs(docs, ["flexbox"]);
    expect(r.map((d) => d.slug)).toEqual(["flex"]);
  });
  it("requires every term to match", () => {
    expect(rankDocs(docs, ["layout", "grid"]).map((d) => d.slug)).toEqual(["grid"]);
    expect(rankDocs(docs, ["layout", "array"])).toEqual([]);
  });
  it("returns an empty list when nothing matches", () => {
    expect(rankDocs(docs, ["zzzz"])).toEqual([]);
  });
  it("title hits outrank definition hits", () => {
    const a = doc({ slug: "a", title: "Container", definition: "" });
    const b = doc({ slug: "b", title: "Other", definition: "a container" });
    expect(rankDocs([b, a], ["container"]).map((d) => d.slug)).toEqual(["a", "b"]);
    expect(scoreDoc(a, ["container"])).toBeGreaterThan(scoreDoc(b, ["container"]));
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 25 }, (_, i) => i);
  it("slices pages and clamps out-of-range pages", () => {
    expect(paginate(items, 1, 10).items).toHaveLength(10);
    expect(paginate(items, 3, 10).items).toHaveLength(5);
    expect(paginate(items, 99, 10).page).toBe(3);
    expect(paginate(items, 0, 10).page).toBe(1);
  });
  it("handles empty lists", () => {
    const p = paginate([], 1, 10);
    expect(p.total).toBe(0);
    expect(p.totalPages).toBe(1);
  });
  it("caps the page size", () => {
    expect(paginate(items, 1, 1000).pageSize).toBe(50);
  });
});
