import { describe, expect, it } from "vitest";
import { SupabaseStorage } from "@/lib/storage/supabase";

function fake(handler: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return handler(url, init); }) as unknown as typeof fetch;
  return { calls, store: new SupabaseStorage("https://abc.supabase.co/", "service-key", "uploads", f) };
}

describe("SupabaseStorage", () => {
  it("uploads without overwriting and sends the key as a path", async () => {
    const { calls, store } = fake(() => new Response("{}", { status: 200 }));
    await store.put("documents/abc123/ff00.pdf", new Uint8Array([1, 2]));
    expect(calls[0].url).toBe("https://abc.supabase.co/storage/v1/object/uploads/documents/abc123/ff00.pdf");
    expect((calls[0].init.headers as Record<string, string>)["x-upsert"]).toBe("false");
  });
  it("rejects unsafe keys before any request", async () => {
    const { calls, store } = fake(() => new Response("{}"));
    for (const k of ["../x.pdf", "a//b.pdf", "A/b.pdf", "a b.pdf", "a/b"]) {
      let threw = false;
      try { await store.get(k); } catch { threw = true; }
      expect(threw).toBe(true);
    }
    expect(calls.length).toBe(0);
  });
  it("returns null for a missing object and throws on other errors", async () => {
    expect(await fake(() => new Response("", { status: 404 })).store.get("a/b.pdf")).toBeNull();
    expect(await fake(() => new Response('{"error":"Object not found"}', { status: 400 })).store.get("a/b.pdf")).toBeNull();
    let threw = false;
    try { await fake(() => new Response("", { status: 500 })).store.get("a/b.pdf"); } catch { threw = true; }
    expect(threw).toBe(true);
  });
  it("downloads bytes", async () => {
    const out = await fake(() => new Response(new Uint8Array([7, 8, 9]))).store.get("a/b.pdf");
    expect(Array.from(out ?? [])).toEqual([7, 8, 9]);
  });
});
