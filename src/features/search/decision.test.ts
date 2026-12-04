import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isPrefetchRequest, searchMode, shouldRunSearch } from "./decision";
import { normaliseQuery } from "./normalise-query";
import { parseSearchParams } from "./params";

const mode = (raw: Record<string, string>, prefetch = false) =>
  searchMode(parseSearchParams(raw), prefetch);

describe("shouldRunSearch", () => {
  it.each([
    ["", true],
    ["\t\n", true],
    ["a", false],
    ["a  ", false],
    ["😀", false],
    ["ab", true],
    ["é", false],
    ["mwekezaji", true],
  ])("%j -> %s", (q, expected) => {
    expect(shouldRunSearch(normaliseQuery(q), false)).toBe(expected);
  });
  it("never runs on a prefetch", () => {
    expect(shouldRunSearch("nutritionist", true)).toBe(false);
  });
  it("property: runs only for an empty query or 2+ code points, and no prefetch", () => {
    fc.assert(
      fc.property(fc.string({ unit: "binary" }), fc.boolean(), (raw, pre) => {
        const q = normaliseQuery(raw);
        const n = Array.from(q.replaceAll(" ", "")).length;
        expect(shouldRunSearch(q, pre)).toBe(!pre && (q === "" || n >= 2));
      }),
    );
  });
});

describe("searchMode", () => {
  it("bare /search browses", () => expect(mode({})).toBe("run"));
  it("bare /search on a prefetch is empty", () => expect(mode({}, true)).toBe("empty"));
  it("?q= browses", () => expect(mode({ q: "" })).toBe("run"));
  it("?q=a is hint", () => expect(mode({ q: "a" })).toBe("hint"));
  it("?type=person with no query browses people", () => expect(mode({ type: "person" })).toBe("run"));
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
