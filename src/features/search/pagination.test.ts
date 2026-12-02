import { describe, expect, it } from "vitest";
import { paginate, searchHref } from "./pagination";
import type { SearchRequest } from "./params";

const req = (over: Partial<SearchRequest> = {}): SearchRequest => ({
  query: "nutritionist",
  type: "all",
  city: null,
  page: 1,
  touched: true,
  ...over,
});

describe("paginate", () => {
  it("first page, full: Next only", () => {
    expect(paginate(req(), 20)).toEqual({
      state: "first",
      prevHref: null,
      nextHref: "/search?q=nutritionist&page=2",
    });
  });
  it("first page, short: no links", () => {
    expect(paginate(req(), 7)).toEqual({ state: "last", prevHref: null, nextHref: null });
  });
  it("middle page: both links", () => {
    expect(paginate(req({ page: 3 }), 20)).toEqual({
      state: "middle",
      prevHref: "/search?q=nutritionist&page=2",
      nextHref: "/search?q=nutritionist&page=4",
    });
  });
  it("last page: Previous only", () => {
    const m = paginate(req({ page: 3 }), 5);
    expect(m.state).toBe("last");
    expect(m.prevHref).toBe("/search?q=nutritionist&page=2");
    expect(m.nextHref).toBeNull();
  });
  it("empty page 2 is beyond and keeps Previous (page 1 link has no page)", () => {
    expect(paginate(req({ page: 2 }), 0)).toEqual({
      state: "beyond",
      prevHref: "/search?q=nutritionist",
      nextHref: null,
    });
  });
  it("page 50 with 20 rows has no Next", () => {
    const m = paginate(req({ page: 50 }), 20);
    expect(m.nextHref).toBeNull();
    expect(m.state).toBe("last");
    expect(m.prevHref).toBe("/search?q=nutritionist&page=49");
  });
  it("page 1 with 0 rows is last", () => {
    expect(paginate(req(), 0)).toEqual({ state: "last", prevHref: null, nextHref: null });
  });
});

describe("searchHref", () => {
  it("keeps q, type and city in order", () => {
    expect(searchHref(req({ type: "business", city: "Nairobi" }), 2)).toBe(
      "/search?q=nutritionist&type=business&city=Nairobi&page=2",
    );
  });
  it("omits type=all, null city and page 1", () => {
    expect(searchHref(req(), 1)).toBe("/search?q=nutritionist");
  });
  it("encodes &, # and spaces", () => {
    expect(searchHref(req({ query: "a&b #c d" }), 1)).toBe("/search?q=a%26b+%23c+d");
  });
});
