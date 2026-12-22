import { describe, expect, it } from "vitest";
import * as T from "@/engine/visualization/timeline";

describe("timeline", () => {
  it("clamps navigation", () => {
    let p = T.createPlayback(3);
    p = T.prev(p); expect(p.index).toBe(0);
    p = T.next(T.next(T.next(p))); expect(p.index).toBe(2);
    expect(T.atEnd(p)).toBe(true);
    expect(T.seek(p, -5).index).toBe(0);
    expect(T.seek(p, NaN).index).toBe(2);
  });
  it("play restarts from the end and stops by itself", () => {
    let p = T.seek(T.createPlayback(3), 2);
    p = T.play(p); expect(p.index).toBe(0); expect(p.playing).toBe(true);
    p = T.tick(p); expect(p.index).toBe(1);
    p = T.tick(p); expect(p.index).toBe(2); expect(p.playing).toBe(false);
    expect(T.tick(p)).toBe(p);
  });
  it("handles empty and single-frame traces", () => {
    expect(T.play(T.createPlayback(0)).playing).toBe(false);
    expect(T.play(T.createPlayback(1)).playing).toBe(false);
    expect(T.progress(T.createPlayback(1))).toBe(1);
    expect(T.progress(T.seek(T.createPlayback(5), 2))).toBe(0.5);
  });
  it("speed and reset", () => {
    let p = T.setSpeed(T.createPlayback(4), 2); expect(T.intervalMs(p)).toBe(450);
    expect(T.setSpeed(p, 3).speed).toBe(2);
    p = T.reset(T.play(T.next(p))); expect(p.index).toBe(0); expect(p.playing).toBe(false);
    expect(T.togglePlay(T.createPlayback(3)).playing).toBe(true);
  });
});
