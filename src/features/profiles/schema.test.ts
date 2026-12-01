import { describe, expect, it } from "vitest";
import { parseTags, personSchema } from "./schema";

const parse = (o: object) => personSchema.safeParse({ displayName: "Amina", bio: "Hi", tags: "nutrition", ...o });
const tags = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`).join(",");

describe("parseTags", () => {
  it("trims, lowercases and drops empties and duplicates in first seen order", () => {
    expect(parseTags(" Plumber, ,NUTRITION,,plumber , Chef ")).toEqual(["plumber", "nutrition", "chef"]);
  });
  it("returns an empty list for blank input", () => {
    expect(parseTags(" , ,")).toEqual([]);
  });
});

describe("personSchema", () => {
  it("accepts valid fields", () => {
    expect(parse({}).success).toBe(true);
  });
  it("rejects a blank display name", () => {
    expect(parse({ displayName: "   " }).success).toBe(false);
  });
  it("accepts 80 and rejects 81 character display names", () => {
    expect(parse({ displayName: "a".repeat(80) }).success).toBe(true);
    expect(parse({ displayName: "a".repeat(81) }).success).toBe(false);
  });
  it("accepts 1000 and rejects 1001 character bios", () => {
    expect(parse({ bio: "a".repeat(1000) }).success).toBe(true);
    expect(parse({ bio: "a".repeat(1001) }).success).toBe(false);
  });
  it("stores an empty bio as null", () => {
    const r = parse({ bio: "  " });
    expect(r.success && r.data.bio).toBeNull();
  });
  it("normalises tags", () => {
    const r = parse({ tags: " Plumber,, plumber ,Chef" });
    expect(r.success && r.data.tags).toEqual(["plumber", "chef"]);
  });
  it("accepts 20 and rejects 21 tags", () => {
    expect(parse({ tags: tags(20) }).success).toBe(true);
    expect(parse({ tags: tags(21) }).success).toBe(false);
  });
  it("accepts 40 and rejects 41 character tags", () => {
    expect(parse({ tags: "a".repeat(40) }).success).toBe(true);
    expect(parse({ tags: "a".repeat(41) }).success).toBe(false);
  });
});
