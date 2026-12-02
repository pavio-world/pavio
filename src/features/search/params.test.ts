import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CITIES } from "@/config/cities";
import { PAGE_CAP, PAGE_SIZE, parseSearchParams } from "./params";

const KEYS = ["city", "page", "query", "touched", "type"];

describe("parseSearchParams", () => {
  it("exports the page constants", () => {
    expect(PAGE_SIZE).toBe(20);
    expect(PAGE_CAP).toBe(50);
  });
  it("normalises q", () => {
    expect(parseSearchParams({ q: "  nutri   tionist " }).query).toBe("nutri tionist");
    expect(parseSearchParams({}).query).toBe("");
  });
  it("type: valid, invalid, absent", () => {
    expect(parseSearchParams({ type: "person" }).type).toBe("person");
    expect(parseSearchParams({ type: "business" }).type).toBe("business");
    expect(parseSearchParams({ type: "robot" }).type).toBe("all");
    expect(parseSearchParams({ type: "all" }).type).toBe("all");
    expect(parseSearchParams({}).type).toBe("all");
  });
  it("city: in the list, not in it, empty, too long", () => {
    expect(parseSearchParams({ city: "Nairobi" }).city).toBe("Nairobi");
    expect(parseSearchParams({ city: " Kisumu " }).city).toBe("Kisumu");
    expect(parseSearchParams({ city: "nairobi" }).city).toBeNull();
    expect(parseSearchParams({ city: "Paris" }).city).toBeNull();
    expect(parseSearchParams({ city: "" }).city).toBeNull();
    expect(parseSearchParams({ city: "Nairobi" + "x".repeat(70) }).city).toBeNull();
    expect(parseSearchParams({}).city).toBeNull();
  });
  it("page: valid, out of range, malformed, absent", () => {
    expect(parseSearchParams({ page: "3" }).page).toBe(3);
    expect(parseSearchParams({ page: "50" }).page).toBe(50);
    for (const p of ["0", "-2", "1.5", "abc", "51", "1000", "", " 2"]) {
      expect(parseSearchParams({ page: p }).page).toBe(1);
    }
    expect(parseSearchParams({}).page).toBe(1);
  });
  it("repeated parameters use the first value", () => {
    const r = parseSearchParams({ q: ["a b", "c"], type: ["business", "person"], city: ["Thika", "Nyeri"], page: ["4", "5"] });
    expect(r).toEqual({ query: "a b", type: "business", city: "Thika", page: 4, touched: true });
    expect(parseSearchParams({ q: [], page: [] }).query).toBe("");
  });
  it("hostile keys leave exactly the five fields", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    const r = parseSearchParams({ searcher: id, p_searcher: id, profile: id, user: id });
    expect(Object.keys(r).sort()).toEqual(KEYS);
    expect(JSON.stringify(r)).not.toContain(id);
    expect(r.touched).toBe(false);
  });
  it("touched is true when any of q, type, city or page is present", () => {
    expect(parseSearchParams({}).touched).toBe(false);
    expect(parseSearchParams({ q: "" }).touched).toBe(true);
    expect(parseSearchParams({ type: "x" }).touched).toBe(true);
    expect(parseSearchParams({ city: "" }).touched).toBe(true);
    expect(parseSearchParams({ page: "zzz" }).touched).toBe(true);
    expect(parseSearchParams({ other: "1" }).touched).toBe(false);
  });
});

// Property 4, parser half: the searcher id is never read from the URL.
describe("Property 4: searcher id never comes from the URL", () => {
  it("any extra keys, with any values, never change the output shape or content", () => {
    fc.assert(
      fc.property(
        fc.dictionary(
          fc.constantFrom("searcher", "p_searcher", "profile", "user", "profile_id", "acting"),
          fc.oneof(fc.uuid(), fc.array(fc.uuid(), { maxLength: 3 })),
        ),
        (extra) => {
          const base = { q: "plumber", type: "person" };
          const r = parseSearchParams({ ...base, ...extra });
          expect(r).toEqual(parseSearchParams(base));
          expect(Object.keys(r).sort()).toEqual(KEYS);
        },
      ),
    );
  });
  it("never throws and always yields valid fields for arbitrary input", () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string(), fc.oneof(fc.string(), fc.array(fc.string()), fc.constant(undefined))),
        (raw) => {
          const r = parseSearchParams(raw);
          expect(["all", "person", "business"]).toContain(r.type);
          expect(r.city === null || (CITIES as readonly string[]).includes(r.city)).toBe(true);
          expect(Number.isInteger(r.page) && r.page >= 1 && r.page <= PAGE_CAP).toBe(true);
          expect(Object.keys(r).sort()).toEqual(KEYS);
        },
      ),
    );
  });
});
