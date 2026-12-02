import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { SearchRequest } from "./params";
import { buildSearchArgs } from "./search-args";

const req = (over: Partial<SearchRequest> = {}): SearchRequest => ({
  query: "plumber",
  type: "all",
  city: null,
  page: 1,
  touched: true,
  ...over,
});

describe("buildSearchArgs", () => {
  it("omits type, city and searcher when unset", () => {
    expect(buildSearchArgs(req(), null)).toEqual({ p_query: "plumber", p_limit: 20, p_offset: 0 });
  });
  it("has no searcher key by default", () => {
    expect("p_searcher" in buildSearchArgs(req(), null)).toBe(false);
  });
  it("includes type, city and searcher when set", () => {
    expect(buildSearchArgs(req({ type: "business", city: "Nairobi" }), "abc")).toEqual({
      p_query: "plumber",
      p_limit: 20,
      p_offset: 0,
      p_type: "business",
      p_city: "Nairobi",
      p_searcher: "abc",
    });
  });
  it("computes offset for pages 1, 2 and 50", () => {
    expect(buildSearchArgs(req({ page: 1 }), null).p_offset).toBe(0);
    expect(buildSearchArgs(req({ page: 2 }), null).p_offset).toBe(20);
    expect(buildSearchArgs(req({ page: 50 }), null).p_offset).toBe(980);
  });
  it("never sends an empty string for an optional argument", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("all", "person", "business" as const),
        fc.constantFrom(null, "Nairobi", "Kisumu"),
        fc.constantFrom(null, "", "11111111-1111-4111-8111-111111111111"),
        (type, city, searcher) => {
          const args = buildSearchArgs(req({ type: type as SearchRequest["type"], city }), searcher);
          expect(Object.values(args)).not.toContain("");
        },
      ),
    );
  });
});
