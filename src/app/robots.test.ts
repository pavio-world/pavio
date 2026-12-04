import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

describe("robots and sitemap for /view-as", () => {
  it("disallows /view-as", () => {
    const rules = robots().rules;
    const disallow = (Array.isArray(rules) ? rules[0] : rules).disallow;
    expect(disallow).toContain("/view-as");
  });
  it("lists no /view-as in the sitemap", () => {
    expect(sitemap().some((e) => e.url.includes("/view-as"))).toBe(false);
  });
});

describe("robots and sitemap for /search", () => {
  const rules = robots().rules;
  const disallow = ([] as string[]).concat((Array.isArray(rules) ? rules[0] : rules).disallow ?? []);
  // Robots matching: a trailing `$` anchors the path end, anything else is a prefix.
  const blocked = (path: string) =>
    disallow.some((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r)));

  it("lists the three search entries", () => {
    for (const r of ["/search$", "/search?", "/search/"]) expect(disallow).toContain(r);
  });
  it("blocks /search, its query form and subpaths", () => {
    for (const p of ["/search", "/search?q=a", "/search/x"]) expect(blocked(p)).toBe(true);
  });
  it("leaves lookalike paths open", () => {
    for (const p of ["/searchlight", "/searcher"]) expect(blocked(p)).toBe(false);
  });
  it("keeps the existing entries and lists no /search in the sitemap", () => {
    expect(disallow).toContain("/view-as");
    expect(disallow).toContain("/api/");
    expect(sitemap().some((e) => e.url.includes("/search"))).toBe(false);
  });
});

describe("robots and sitemap for /vouches", () => {
  const rules = robots().rules;
  const disallow = ([] as string[]).concat((Array.isArray(rules) ? rules[0] : rules).disallow ?? []);
  const blocked = (path: string) =>
    disallow.some((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r)));

  it("lists the three vouches entries and never a bare /vouches", () => {
    for (const r of ["/vouches$", "/vouches?", "/vouches/"]) expect(disallow).toContain(r);
    expect(disallow).not.toContain("/vouches");
  });
  it("blocks /vouches, its query form and subpaths", () => {
    for (const p of ["/vouches", "/vouches?tab=received", "/vouches/new"]) expect(blocked(p)).toBe(true);
  });
  it("leaves /vouchesx open and lists no /vouches in the sitemap", () => {
    expect(blocked("/vouchesx")).toBe(false);
    expect(sitemap().some((e) => e.url.includes("/vouches"))).toBe(false);
  });
});
describe("robots for /write and /gallery", () => {
  const rules = robots().rules;
  const disallow = ([] as string[]).concat((Array.isArray(rules) ? rules[0] : rules).disallow ?? []);
  const blocked = (path: string) =>
    disallow.some((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r)));
  it.each(["/write", "/gallery", "/notifications"])("blocks %s, its query form and subpaths, never a bare prefix", (p) => {
    for (const r of [`${p}$`, `${p}?`, `${p}/`]) expect(disallow).toContain(r);
    expect(disallow).not.toContain(p);
    for (const q of [p, `${p}?x=1`, `${p}/new`]) expect(blocked(q)).toBe(true);
    expect(sitemap().some((e) => e.url.includes(p))).toBe(false);
  });
  it("leaves handles like /writer and /gallerynews open", () => {
    for (const p of ["/writer", "/gallerynews", "/notificationsx"]) expect(blocked(p)).toBe(false);
  });
});
describe("robots for stories", () => {
  const rules = robots().rules;
  const disallow = ([] as string[]).concat((Array.isArray(rules) ? rules[0] : rules).disallow ?? []);
  it("blocks /[handle]/stories and covers /home/story through /home", () => {
    expect(disallow).toContain("/*/stories");
    expect("/home/story".startsWith(disallow.find((r) => r === "/home")!)).toBe(true);
  });
});
