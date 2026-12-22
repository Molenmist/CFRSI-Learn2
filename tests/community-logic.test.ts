import { describe, expect, it } from "vitest";
import { canViewContent, checkSpam, extractMentions, normalizeBody, parseTags, voteDelta } from "@/lib/community/spam";

const base = { body: "How do I reverse a string in Python without slicing?", accountAgeMs: 10 * 86_400_000 };

describe("checkSpam", () => {
  it("accepts a normal question", () => {
    expect(checkSpam({ ...base, title: "Reverse a string" }).ok).toBe(true);
  });
  it("enforces title and body length", () => {
    expect(checkSpam({ ...base, title: "hey" }).ok).toBe(false);
    expect(checkSpam({ ...base, title: "x".repeat(201) }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "a" }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "x ".repeat(11_000) }).ok).toBe(false);
  });
  it("limits links, more strictly for new accounts", () => {
    const links = "see http://a.com http://b.com and http://c.com ok";
    expect(checkSpam({ ...base, body: links }).ok).toBe(true);
    expect(checkSpam({ ...base, body: links + " http://d.com" }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "http://a.com http://b.com", accountAgeMs: 1000 }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "just http://a.com here", accountAgeMs: 1000 }).ok).toBe(true);
  });
  it("rejects repeated characters, repeated words and shouting", () => {
    expect(checkSpam({ ...base, body: "a".repeat(30) }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "buy buy buy buy buy buy buy buy buy now" }).ok).toBe(false);
    expect(checkSpam({ ...base, body: "THIS IS ALL CAPITAL LETTERS AND VERY LOUD INDEED" }).ok).toBe(false);
  });
  it("rejects an exact duplicate of a recent post, ignoring case and spacing", () => {
    expect(checkSpam({ ...base, recentBodies: [normalizeBody("  HOW do I reverse a string in Python without slicing?  ")] }).ok).toBe(false);
  });
  it("applies configured blocked phrases", () => {
    expect(checkSpam({ ...base, body: "Get FREE money now, honestly", blockedPhrases: ["free money"] }).ok).toBe(false);
    expect(checkSpam({ ...base, blockedPhrases: ["free money", "  "] }).ok).toBe(true);
  });
});

describe("votes", () => {
  it("computes score deltas for every transition", () => {
    expect(voteDelta(0, 1)).toBe(1);
    expect(voteDelta(0, -1)).toBe(-1);
    expect(voteDelta(1, -1)).toBe(-2);
    expect(voteDelta(-1, 1)).toBe(2);
    expect(voteDelta(1, 0)).toBe(-1);
    expect(voteDelta(-1, 0)).toBe(1);
    expect(voteDelta(1, 1)).toBe(0);
  });
  it("clamps out-of-range values so a client cannot inflate scores", () => {
    expect(voteDelta(0, 50)).toBe(1);
    expect(voteDelta(0, -50)).toBe(-1);
  });
});

describe("mentions and tags", () => {
  it("extracts unique usernames and ignores emails", () => {
    expect(extractMentions("hi @Ada_L and @bob, also @ada_l. mail me at x@example.com")).toEqual(["ada_l", "bob"]);
    expect(extractMentions("@ab too short")).toEqual([]);
  });
  it("caps mentions", () => {
    expect(extractMentions(Array.from({ length: 20 }, (_, i) => `@user${i}x`).join(" "), 10)).toHaveLength(10);
  });
  it("normalises, de-duplicates and caps tags", () => {
    expect(parseTags(["JavaScript", " javascript ", "C++", "a", "hello world", "x1", "x2", "x3"])).toEqual(["javascript", "c++", "hello-world", "x1", "x2"]);
  });
});

describe("canViewContent", () => {
  const post = (over: Partial<{ status: string; authorId: string; groupId: string | null }> = {}) => ({ status: "PUBLISHED", authorId: "a", groupId: null, ...over });
  const viewer = (over: Partial<{ id: string; isModerator: boolean; memberOfGroup: boolean }> = {}) => ({ id: "v", isModerator: false, memberOfGroup: false, ...over });
  it("shows published public content to everyone", () => {
    expect(canViewContent(post(), null)).toBe(true);
  });
  it("hides hidden content except from its author and moderators", () => {
    expect(canViewContent(post({ status: "HIDDEN" }), viewer())).toBe(false);
    expect(canViewContent(post({ status: "HIDDEN" }), viewer({ id: "a" }))).toBe(true);
    expect(canViewContent(post({ status: "HIDDEN" }), viewer({ isModerator: true }))).toBe(true);
    expect(canViewContent(post({ status: "HIDDEN" }), null)).toBe(false);
  });
  it("shows removed content to moderators only, never to the author", () => {
    expect(canViewContent(post({ status: "REMOVED" }), viewer({ id: "a" }))).toBe(false);
    expect(canViewContent(post({ status: "REMOVED" }), viewer({ isModerator: true }))).toBe(true);
  });
  it("keeps group content for members and moderators only", () => {
    expect(canViewContent(post({ groupId: "g" }), null)).toBe(false);
    expect(canViewContent(post({ groupId: "g" }), viewer())).toBe(false);
    expect(canViewContent(post({ groupId: "g" }), viewer({ memberOfGroup: true }))).toBe(true);
    expect(canViewContent(post({ groupId: "g" }), viewer({ isModerator: true }))).toBe(true);
  });
});
