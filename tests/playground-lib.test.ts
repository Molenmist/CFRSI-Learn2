import { describe, expect, it } from "vitest";
import { crc32, createZip } from "@/lib/playground/zip";
import { buildPreviewDoc, PREVIEW_CSP } from "@/lib/playground/preview";
import { defaultFiles, entryFor, isValidFileName, validateProject, MAX_FILES } from "@/lib/playground/files";

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});

describe("createZip", () => {
  it("writes the local, central and end records", () => {
    const zip = createZip([{ name: "a.txt", content: "hello" }, { name: "b.js", content: "x" }]);
    expect(Array.from(zip.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(Array.from(zip.slice(zip.length - 22, zip.length - 18))).toEqual([0x50, 0x4b, 0x05, 0x06]);
    // entry count is stored twice in the end record
    expect(zip[zip.length - 12]).toBe(2);
    expect(zip[zip.length - 14]).toBe(2);
  });
  it("handles an empty project and non-ASCII content", () => {
    expect(createZip([]).length).toBe(22);
    expect(createZip([{ name: "é.txt", content: "ünï" }]).length).toBeGreaterThan(22);
  });
});

describe("file validation", () => {
  it("rejects traversal, slashes, leading dots and long names", () => {
    for (const bad of ["../a.js", "a/b.js", ".env", "..", "a..b", "x".repeat(41), "", "a b.js"]) expect(isValidFileName(bad)).toBe(false);
    for (const ok of ["main.js", "style.css", "my-file_2.py", "a"]) expect(isValidFileName(ok)).toBe(true);
  });
  it("validates whole projects", () => {
    expect(validateProject(defaultFiles("javascript"), "javascript")).toBeNull();
    expect(validateProject(defaultFiles("web"), "web")).toBeNull();
    expect(validateProject([], "python")).toMatch(/at least one/);
    expect(validateProject([{ name: "a.js", content: "" }, { name: "a.js", content: "" }], "javascript")).toMatch(/Two files/);
    expect(validateProject(Array.from({ length: MAX_FILES + 1 }, (_, i) => ({ name: `f${i}.js`, content: "" })), "javascript")).toMatch(/at most/);
    expect(validateProject([{ name: "a.js", content: "x".repeat(70000) }], "javascript")).toMatch(/64 KB/);
    expect(validateProject([{ name: "a.txt", content: "" }], "python")).toMatch(/\.py/);
  });
  it("picks main.* as the entry file when present", () => {
    const files = [{ name: "util.py", content: "" }, { name: "main.py", content: "" }];
    expect(entryFor("python", files)).toBe("main.py");
    expect(entryFor("python", files, "util.py")).toBe("util.py");
    expect(entryFor("python", [{ name: "a.txt", content: "" }])).toBeNull();
  });
});

describe("buildPreviewDoc", () => {
  const files = [
    { name: "index.html", content: '<html><head><link rel="stylesheet" href="s.css"></head><body><script src="a.js"></script></body></html>' },
    { name: "s.css", content: "body{color:red}" },
    { name: "a.js", content: "console.log(1)" },
  ];
  it("inlines referenced stylesheets and scripts", () => {
    const doc = buildPreviewDoc(files);
    expect(doc).toContain("<style>body{color:red}</style>");
    expect(doc).toContain("<script>console.log(1)</script>");
    expect(doc).not.toContain('href="s.css"');
  });
  it("puts a network-blocking CSP before any project code", () => {
    const doc = buildPreviewDoc(files);
    expect(doc).toContain(PREVIEW_CSP);
    expect(doc.indexOf("Content-Security-Policy")).toBeLessThan(doc.indexOf("console.log(1)"));
    expect(PREVIEW_CSP).toContain("default-src 'none'");
    expect(PREVIEW_CSP).not.toContain("connect-src *");
  });
  it("cannot be broken out of with a closing script tag in project code", () => {
    const doc = buildPreviewDoc([{ name: "index.html", content: '<html><head></head><body><script src="a.js"></script></body></html>' }, { name: "a.js", content: 'var s="</script><img src=x onerror=alert(1)>"' }]);
    expect(doc).not.toContain('</script><img');
  });
  it("leaves references to unknown files alone (the CSP will block them)", () => {
    const doc = buildPreviewDoc([{ name: "index.html", content: '<html><head></head><body><script src="https://evil.example/x.js"></script></body></html>' }]);
    expect(doc).toContain("https://evil.example/x.js");
    expect(doc).toContain("default-src 'none'");
  });
  it("builds a document when there is no HTML file", () => {
    const doc = buildPreviewDoc([{ name: "a.js", content: "console.log(2)" }, { name: "a.css", content: "p{}" }]);
    expect(doc).toContain("<script>console.log(2)</script>");
    expect(doc).toContain("<style>p{}</style>");
  });
  it("captures console output for the parent page", () => {
    expect(buildPreviewDoc(files)).toContain("lw-preview");
  });
});
