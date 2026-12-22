import type { Storage } from "@/lib/storage/storage";

/** Same key shape as the disk driver. Kept here so this file has no runtime dependency on storage.ts. */
const KEY_RE = /^[a-z0-9][a-z0-9_-]{0,40}(\/[a-z0-9][a-z0-9_-]{0,60}){0,3}\.[a-z0-9]{1,8}$/;

/**
 * Supabase Storage over its REST API (no extra dependency). Server-side only: it uses the service role key, which
 * bypasses all access rules, so that key must never reach the browser. Files are served only through our own routes
 * (which check permissions), so the bucket must be PRIVATE.
 */
export class SupabaseStorage implements Storage {
  private readonly base: string;
  private readonly serviceKey: string;
  private readonly fetchImpl: typeof fetch;
  constructor(projectUrl: string, serviceKey: string, bucket: string, fetchImpl: typeof fetch = fetch) {
    this.serviceKey = serviceKey;
    this.fetchImpl = fetchImpl;
    this.base = `${projectUrl.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}`;
  }

  private url(key: string): string {
    if (!KEY_RE.test(key) || key.includes("..") || key.includes("//")) throw new Error("Invalid storage key.");
    return `${this.base}/${key.split("/").map(encodeURIComponent).join("/")}`;
  }
  private headers(extra: Record<string, string> = {}) {
    return { Authorization: `Bearer ${this.serviceKey}`, apikey: this.serviceKey, ...extra };
  }

  async put(key: string, data: Uint8Array) {
    const res = await this.fetchImpl(this.url(key), {
      method: "POST",
      headers: this.headers({ "Content-Type": "application/octet-stream", "x-upsert": "false" }), // never overwrite
      body: data as BodyInit,
    });
    if (!res.ok) throw new Error(`Supabase storage upload failed (HTTP ${res.status}).`);
  }

  async get(key: string) {
    const res = await this.fetchImpl(this.url(key), { headers: this.headers(), cache: "no-store" });
    if (res.status === 404) return null;
    if (res.status === 400) {
      // Supabase reports a missing object as 400 with a JSON body that says so.
      const body = await res.text().catch(() => "");
      if (/not.?found/i.test(body)) return null;
      throw new Error("Supabase storage download failed (HTTP 400).");
    }
    if (!res.ok) throw new Error(`Supabase storage download failed (HTTP ${res.status}).`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async delete(key: string) {
    const res = await this.fetchImpl(this.url(key), { method: "DELETE", headers: this.headers() });
    if (!res.ok && res.status !== 404 && res.status !== 400) throw new Error(`Supabase storage delete failed (HTTP ${res.status}).`);
  }
}
