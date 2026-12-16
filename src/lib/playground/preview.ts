import type { PlaygroundFile } from "@/lib/playground/files";

/**
 * Builds the srcdoc for the live HTML/CSS/JS preview. The preview runs entirely in the browser inside an iframe
 * with sandbox="allow-scripts" (no allow-same-origin), so it has an opaque origin and cannot touch the page, cookies
 * or storage. The injected Content-Security-Policy additionally blocks every network request: no fetch, XHR,
 * WebSocket, external script, image or font. Only code that is part of the project can run.
 */
export const PREVIEW_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:";

export const PREVIEW_MESSAGE_SOURCE = "lw-preview";

const CAPTURE_SCRIPT = `<script>(function(){
  function send(level, args){
    try { parent.postMessage({ source: "${PREVIEW_MESSAGE_SOURCE}", level: level, text: Array.prototype.map.call(args, function(a){
      try { return typeof a === "string" ? a : JSON.stringify(a); } catch (e) { return String(a); } }).join(" ") }, "*"); } catch (e) {}
  }
  ["log","info","warn","error"].forEach(function(l){ var o = console[l]; console[l] = function(){ send(l, arguments); o.apply(console, arguments); }; });
  window.addEventListener("error", function(e){ send("error", [e.message + (e.lineno ? " (line " + e.lineno + ")" : "")]); });
  window.addEventListener("unhandledrejection", function(e){ send("error", ["Unhandled promise rejection: " + (e.reason && e.reason.message || e.reason)]); });
})();</script>`;

function escapeScript(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}
function escapeStyle(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

export function buildPreviewDoc(files: PlaygroundFile[]): string {
  const byName = new Map(files.map((f) => [f.name, f.content]));
  let html = files.find((f) => f.name === "index.html")?.content ?? files.find((f) => f.name.endsWith(".html"))?.content;

  if (html === undefined) {
    const css = files.filter((f) => f.name.endsWith(".css")).map((f) => `<style>${escapeStyle(f.content)}</style>`).join("\n");
    const js = files.filter((f) => f.name.endsWith(".js")).map((f) => `<script>${escapeScript(f.content)}</script>`).join("\n");
    html = `<!doctype html><html><head><meta charset="utf-8">${css}</head><body>${js}</body></html>`;
  } else {
    html = html.replace(/<link\b[^>]*>/gi, (tag) => {
      if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
      const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      const css = href ? byName.get(href) : undefined;
      return css === undefined ? tag : `<style>${escapeStyle(css)}</style>`;
    });
    html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, _a, src: string) => {
      const js = byName.get(src);
      return js === undefined ? tag : `<script>${escapeScript(js)}</script>`;
    });
  }

  const inject = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">${CAPTURE_SCRIPT}`;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (m) => `${m}${inject}`);
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (m) => `${m}<head>${inject}</head>`);
  return `<!doctype html><html><head>${inject}</head><body>${html}</body></html>`;
}
