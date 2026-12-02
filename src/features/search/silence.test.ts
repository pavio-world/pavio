import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const FEATURE = "src/features/search";
const PAGE_DIR = "src/app/(public)/search";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const base = (rel: string) => rel.split("/").pop();
const linesOf = (s: string, re: RegExp) => s.split("\n").filter((l) => re.test(l));
// A <Link ...> opening tag, which may span lines; `=>` inside it does not end the tag.
const linkTags = (s: string) => s.match(/<Link\b(?:=>|[^>=]|=(?!>))*>/g) ?? [];

type Rule = [string, (src: string, rel: string) => boolean];

// Every rule is a hard failure; there is no warn only mode.
const rules: Rule[] = [
  ["client component or timer", (s) => /["']use client["']|\b(?:useEffect|setTimeout|setInterval|onChange|useRouter|requestSubmit)\b/.test(s)],
  ["network call", (s) => /\bfetch\(|\bsendBeacon\b/.test(s)],
  ["secret key import", (s) => /supabase\/admin/.test(s)],
  ["public env variable", (s) => /NEXT_PUBLIC_/.test(s)],
  ["table read", (s) => /(?<!\bArray)\.from\(/.test(s)],
  ["search_directory outside query.ts", (s, rel) => /rpc\(\s*["']search_directory["']/.test(s) && base(rel) !== "query.ts"],
  ["get request", (s) => /get:\s*true/.test(s)],
  ["searcher outside search-args.ts", (s, rel) => /p_searcher/.test(s) && base(rel) !== "search-args.ts"],
  [
    "console mentions private data",
    (s) => (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) => /\b(?:query|city|request|searcher)\b|\.message/.test(c)),
  ],
  ["link without prefetch false", (s) => linkTags(s).some((tag) => !/prefetch=\{false\}/.test(tag))],
  [
    "result list reorders or dedupes",
    (s, rel) => base(rel) === "result-list.tsx" && /\.sort\(|\.reverse\(|\.filter\(|new Set\(/.test(s),
  ],
  [
    "page without noindex",
    (s, rel) => rel === `${PAGE_DIR}/page.tsx` && !/index:\s*false/.test(s),
  ],
  [
    "page runs search more than once or outside run mode",
    (s, rel) =>
      rel === `${PAGE_DIR}/page.tsx` &&
      ((s.match(/\brunSearch\(/g) ?? []).length > 1 ||
        linesOf(s, /\brunSearch\(|\bgetActingContext\(/).some((l) => !/mode === "run"/.test(l))),
  ],
  ["page calls rpc", (s, rel) => rel === `${PAGE_DIR}/page.tsx` && /\.rpc\(/.test(s)],
  [
    "page without BackHomeLink signedIn",
    (s, rel) => rel === `${PAGE_DIR}/page.tsx` && !/<BackHomeLink\b[^>]*\bsignedIn=/.test(s),
  ],
  ["signed-in reads data", (s, rel) => base(rel) === "signed-in.ts" && /\.rpc\(|(?<!\bArray)\.from\(/.test(s)],
  ["suggestions imports", (s, rel) => base(rel) === "suggestions.ts" && /^\s*import\b/m.test(s)],
  [
    "suggestion word translated",
    (s) => /\bt\(\s*(?:word|SUGGESTION_WORDS\b)/.test(s) || /\bt\(\s*suggestionWord\b/.test(s),
  ],
];

function scan(src: string, rel: string): string[] {
  return rules.filter(([, bad]) => bad(src, rel)).map(([name]) => name);
}

const F = `${FEATURE}/x.ts`;
const PAGE = `${PAGE_DIR}/page.tsx`;
const goodPage = `export const metadata = { robots: { index: false } };
const result = mode === "run" ? await runSearch(r, searcherIdOf(await getActingContext())) : null;
<BackHomeLink signedIn={signedIn} lang={lang} />`;

describe("search silence: rules fire on bad input", () => {
  it.each<[string, string, string]>([
    ["client component or timer", '"use client";', F],
    ["client component or timer", "useEffect(() => {});", F],
    ["client component or timer", "setTimeout(go, 1);", F],
    ["client component or timer", "setInterval(go, 1);", F],
    ["client component or timer", "<input onChange={f} />", F],
    ["client component or timer", "const r = useRouter();", F],
    ["client component or timer", "form.requestSubmit();", F],
    ["network call", "fetch('/x')", F],
    ["network call", "navigator.sendBeacon('/x')", F],
    ["secret key import", 'import { c } from "@/lib/supabase/admin";', F],
    ["public env variable", "process.env.NEXT_PUBLIC_X", F],
    ["table read", "supabase.from('profiles')", F],
    ["table read", "Array.from(a); db.from('t')", F],
    ["search_directory outside query.ts", 'supabase.rpc("search_directory", a)', F],
    ["get request", "{ get: true }", `${FEATURE}/query.ts`],
    ["searcher outside search-args.ts", "{ p_searcher: id }", F],
    ["console mentions private data", "console.log(query);", F],
    ["console mentions private data", "console.error(request.city);", F],
    ["console mentions private data", "console.error(error.message);", F],
    ["console mentions private data", "console.log(searcher)", F],
    ["link without prefetch false", '<Link href="/x">a</Link>', F],
    ["link without prefetch false", '<Link\n href={f((x) => x)}\n className="a"\n>a</Link>', F],
    ["result list reorders or dedupes", "rows.sort()", `${FEATURE}/result-list.tsx`],
    ["result list reorders or dedupes", "rows.reverse()", `${FEATURE}/result-list.tsx`],
    ["result list reorders or dedupes", "rows.filter(Boolean)", `${FEATURE}/result-list.tsx`],
    ["result list reorders or dedupes", "new Set(rows)", `${FEATURE}/result-list.tsx`],
    ["page without noindex", goodPage.replace("index: false", "index: true"), PAGE],
    ["page runs search more than once or outside run mode", `${goodPage}\nconst b = mode === "run" && await runSearch(r, s);`, PAGE],
    ["page runs search more than once or outside run mode", goodPage.replace('mode === "run" ? ', "true ? "), PAGE],
    ["page runs search more than once or outside run mode", `${goodPage}\nconst c = await getActingContext();`, PAGE],
    ["page calls rpc", `${goodPage}\nsupabase.rpc("x")`, PAGE],
    ["page without BackHomeLink signedIn", goodPage.replace("signedIn={signedIn} ", ""), PAGE],
    ["page without BackHomeLink signedIn", goodPage.replace(/<BackHomeLink.*/, ""), PAGE],
    ["signed-in reads data", "await supabase.rpc('my_profiles')", `${FEATURE}/signed-in.ts`],
    ["signed-in reads data", "supabase.from('x')", `${FEATURE}/signed-in.ts`],
    ["suggestions imports", 'import { t } from "@/lib/i18n";', `${FEATURE}/suggestions.ts`],
    ["suggestion word translated", "SUGGESTION_WORDS.map((word) => t(word, lang))", F],
    ["suggestion word translated", "t(SUGGESTION_WORDS[0], lang)", F],
  ])("%s: %s", (rule, src, rel) => {
    expect(scan(src, rel)).toContain(rule);
  });

  it("allows the legitimate code", () => {
    expect(scan(goodPage, PAGE)).toEqual([]);
    expect(scan('supabase.rpc("search_directory", args)', `${FEATURE}/query.ts`)).toEqual([]);
    expect(scan("{ p_searcher: id }", `${FEATURE}/search-args.ts`)).toEqual([]);
    expect(scan("console.error(code)", F)).toEqual([]);
    expect(scan("Array.from(q).slice(0, 2)", F)).toEqual([]);
    expect(scan('<Link href="/x" prefetch={false}>a</Link>', F)).toEqual([]);
    expect(scan('<Link\n href={f((x) => x)}\n prefetch={false}\n>a</Link>', F)).toEqual([]);
    expect(scan("rows.map((r) => r.id)", `${FEATURE}/result-list.tsx`)).toEqual([]);
    expect(scan("rows.filter(Boolean)", `${FEATURE}/pagination.ts`)).toEqual([]);
    expect(scan('export const SUGGESTION_WORDS = ["plumber"] as const;', `${FEATURE}/suggestions.ts`)).toEqual([]);
    expect(scan("t(`search.suggest.${word}`, lang)", F)).toEqual([]);
    expect(scan("supabase.auth.getClaims()", `${FEATURE}/signed-in.ts`)).toEqual([]);
  });
});

describe("search silence: real files", () => {
  const files = [FEATURE, PAGE_DIR].flatMap((d) => sourceFiles(join(process.cwd(), d)));

  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(10);
    expect(files.map((f) => relative(process.cwd(), f))).toContain(PAGE);
  });

  it.each(files.map((f) => [relative(process.cwd(), f), f]))("%s is submit only and silent", (rel, f) => {
    expect(scan(readFileSync(f, "utf8"), rel)).toEqual([]);
  });
});
