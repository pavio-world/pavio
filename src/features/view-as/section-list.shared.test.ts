import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RENDERERS } from "./registry";

// The public page and the preview render through one ProfileSections, which uses one SectionList (Req 13.4, 19.5, 27.7).

const IMPORT = /import\s*\{[^}]*\bProfileSections\b[^}]*\}\s*from\s*"@\/features\/profiles\/profile-sections"/;
const SL_IMPORT = /import\s*\{[^}]*\bSectionList\b[^}]*\}\s*from\s*"@\/features\/view-as\/section-list"/;
const EXPORT = /export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\s+SectionList\b|export\s*\{[^}]*\bSectionList\b/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("one shared SectionList", () => {
  it.each(["src/app/(public)/[handle]/page.tsx", "src/app/(app)/view-as/page.tsx"])(
    "%s renders through the shared ProfileSections",
    (page) => {
      expect(readFileSync(page, "utf8")).toMatch(IMPORT);
    },
  );

  it("ProfileSections imports the shared SectionList", () => {
    expect(readFileSync("src/features/profiles/profile-sections.tsx", "utf8")).toMatch(SL_IMPORT);
  });

  it("no other file under src exports a SectionList", () => {
    const exporters = sources("src").filter((f) => EXPORT.test(readFileSync(f, "utf8")));
    expect(exporters).toEqual(["src/features/view-as/section-list.tsx"]);
  });

  it("registers the top8 and received renderers", () => {
    expect(Object.keys(RENDERERS)).toEqual(expect.arrayContaining(["top8", "received"]));
  });
});
