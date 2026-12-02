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
