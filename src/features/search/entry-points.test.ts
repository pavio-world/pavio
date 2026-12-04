import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("search entry points", () => {
  it("links the nav item to /search without prefetch", () => {
    const src = read("src/components/app-nav.tsx");
    expect(src).toContain('{ key: "nav.search", href: "/search" }');
    expect(src).toMatch(/<Link\s+href=\{href\}\s+prefetch=\{false\}/);
  });
  it("links the not found page to /search without prefetch", () => {
    expect(read("src/app/not-found.tsx")).toMatch(/<Link href="\/search" prefetch=\{false\}>/);
  });
  it("renders the search box on the landing and home pages", () => {
    expect(read("src/app/(public)/page.tsx")).toContain("<SearchBox");
    expect(read("src/app/(app)/home/page.tsx")).toContain("<SearchBox");
  });
  it("keeps the search box free of handlers", () => {
    expect(read("src/features/search/search-box.tsx")).not.toMatch(/onChange|onInput|onKey|"use client"/);
  });
  it("marks the search page noindex with the plain title", () => {
    const src = read("src/app/(public)/search/page.tsx");
    expect(src).toContain("index: false");
    expect(src).toContain('title: "Pavio"');
  });
});
