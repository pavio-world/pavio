import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const FEATURE = "src/features/view-as";
const PAGE_DIR = "src/app/(app)/view-as";
const PICKER_DATA = `${FEATURE}/picker/picker-data.ts`;
const PICKER_DIR = `${FEATURE}/picker/`;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`);

// Rules that apply to every scanned file. Each returns the problems found in `src`.
const everywhere: Array<[string, (src: string, rel: string) => boolean]> = [
  [
    "forbidden name",
    (s) =>
      words([
        "can_view",
        "page_items",
        "story_label",
        "record_profile_view",
        "content_items",
        "item_circles",
        "story_views",
        "profile_views",
        "search_appearances",
        "notifications",
        "admin",
      ]).test(s) || /from\("vouches"/.test(s),
  ],
  [
    "forbidden import",
    (s) =>
      /relationships\/actions|circles\/actions|profiles\/actions|business\/actions|(?<!disabled-)relationship-button|supabase\/admin/.test(
        s,
      ),
  ],
  ["circles import outside picker-data", (s, rel) => /@\/features\/circles/.test(s) && rel !== PICKER_DATA],
  [
    "circle field outside picker",
    // The quoted "member_label" is a value of story_label_kind, not the circle column.
    (s, rel) =>
      words(["private_name", "member_label", "show_member_label", "is_all_followers"]).test(
        s.replace(/"member_label"/g, ""),
      ) &&
      !rel.startsWith(PICKER_DIR),
  ],
  ["write or memory", (s) => /cookies\(\)\.set|\blocalStorage\b|\.insert\(/.test(s)],
  ["network call", (s) => /\bfetch\(|\bsendBeacon\b/.test(s)],
  ["console prints message", (s) => (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) => /\.message/.test(c))],
];

function scan(src: string, rel: string): string[] {
  return everywhere.filter(([, bad]) => bad(src, rel)).map(([name]) => name);
}

describe("view as silence: rules fire on bad input", () => {
  it.each([
    ["forbidden name", "x.rpc('can_view')"],
    ["forbidden name", "const a = admin;"],
    ["forbidden name", 'supabase.from("vouches").select()'],
    ["forbidden import", 'import { a } from "@/features/relationships/actions";'],
    ["forbidden import", 'import { B } from "./relationship-button";'],
    ["circle field outside picker", "row.member_label"],
    ["forbidden import", 'import { c } from "@/lib/supabase/admin";'],
    ["circles import outside picker-data", 'import { l } from "@/features/circles/queries";'],
    ["circle field outside picker", "row.private_name"],
    ["write or memory", "cookies().set('a', 'b')"],
    ["write or memory", "localStorage.setItem('a', 'b')"],
    ["write or memory", "db.from('t').insert({})"],
    ["network call", "fetch('/x')"],
    ["network call", "navigator.sendBeacon('/x')"],
    ["console prints message", "console.error(error.message);"],
  ])("%s: %s", (rule, src) => {
    expect(scan(src, `${FEATURE}/x.ts`)).toContain(rule);
  });

  it("allows the legitimate row fields and the picker's own circle data", () => {
    expect(scan("row.story_label_kind; row.story_label_text", `${FEATURE}/x.ts`)).toEqual([]);
    expect(scan('import { a } from "@/features/circles/queries"; private_name', PICKER_DATA)).toEqual([]);
    expect(scan('case "member_label":', `${FEATURE}/x.ts`)).toEqual([]);
    expect(scan('import { D } from "./disabled-relationship-button";', `${FEATURE}/x.ts`)).toEqual([]);
    expect(scan("console.error(code)", `${FEATURE}/x.ts`)).toEqual([]);
  });

  it("requires index: false on the page", () => {
    expect(/index: false/.test("export const metadata = {}")).toBe(false);
  });
});

describe("view as silence: real files", () => {
  const roots = [FEATURE, PAGE_DIR].map((d) => join(process.cwd(), d));
  const files = roots.flatMap(sourceFiles);

  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map((f) => [relative(process.cwd(), f), f]))("%s is read only and silent", (rel, f) => {
    expect(scan(readFileSync(f, "utf8"), rel)).toEqual([]);
  });

  it("the page is not indexed", () => {
    const page = readFileSync(join(process.cwd(), PAGE_DIR, "page.tsx"), "utf8");
    expect(page).toContain("index: false");
  });
});
