import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isPrefetchRequest, searchMode, shouldRunSearch } from "./decision";
import { normaliseQuery } from "./normalise-query";
import { parseSearchParams } from "./params";

const mode = (raw: Record<string, string>, prefetch = false) =>
  searchMode(parseSearchParams(raw), prefetch);

describe("shouldRunSearch", () => {
  it.each([
    ["", false],
    ["a", false],
    ["a  ", false],
    ["😀", false],
    ["ab", true],
    ["é", false],
    ["mwekezaji", true],
    ["\t\n", false],
  ])("%j -> %s", (q, expected) => {
    expect(shouldRunSearch(normaliseQuery(q), false)).toBe(expected);
  });
  it("never runs on a prefetch", () => {
    expect(shouldRunSearch("nutritionist", true)).toBe(false);
  });
  it("property: runs only for 2+ code points and no prefetch", () => {
    fc.assert(
      fc.property(fc.string({ unit: "binary" }), fc.boolean(), (raw, pre) => {
        const q = normaliseQuery(raw);
        const n = Array.from(q.replaceAll(" ", "")).length;
        expect(shouldRunSearch(q, pre)).toBe(!pre && n >= 2);
      }),
    );
  });
});

describe("searchMode", () => {
  it("bare /search is empty", () => expect(mode({})).toBe("empty"));
  it("?q= is hint", () => expect(mode({ q: "" })).toBe("hint"));
  it("?q=a is hint", () => expect(mode({ q: "a" })).toBe("hint"));
  it("?type=person with no query is hint", () => expect(mode({ type: "person" })).toBe("hint"));
  it("a valid query runs", () => expect(mode({ q: "nutritionist" })).toBe("run"));
  it("a valid query on a prefetch is empty", () =>
    expect(mode({ q: "nutritionist" }, true)).toBe("empty"));
});

describe("isPrefetchRequest", () => {
  it("true for next-router-prefetch", () =>
    expect(isPrefetchRequest(new Headers({ "next-router-prefetch": "1" }))).toBe(true));
  it("true for purpose: prefetch", () =>
    expect(isPrefetchRequest(new Headers({ purpose: "prefetch" }))).toBe(true));
  it("false for neither", () => expect(isPrefetchRequest(new Headers())).toBe(false));
});
