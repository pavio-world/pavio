import { describe, expect, it } from "vitest";
import { businessSchema } from "./schema";

const valid = { handle: "javahouse", displayName: "Java House", category: "Cafe", city: "Nairobi", bio: "Coffee", dotColour: "terracotta" };
const parse = (o: object) => businessSchema.safeParse({ ...valid, ...o });

describe("businessSchema", () => {
  it("accepts valid fields", () => {
    expect(parse({}).success).toBe(true);
  });
  it("rejects an uppercase handle", () => {
    expect(parse({ handle: "JavaHouse" }).success).toBe(false);
  });
  it("rejects an unknown dot colour", () => {
    expect(parse({ dotColour: "pink" }).success).toBe(false);
  });
  it.each(["category", "city"])("accepts 80 and rejects 81 characters in %s", (f) => {
    expect(parse({ [f]: "a".repeat(80) }).success).toBe(true);
    expect(parse({ [f]: "a".repeat(81) }).success).toBe(false);
  });
  it("accepts 1000 and rejects 1001 characters in bio", () => {
    expect(parse({ bio: "a".repeat(1000) }).success).toBe(true);
    expect(parse({ bio: "a".repeat(1001) }).success).toBe(false);
  });
  it("turns empty and blank optional values into null", () => {
    const r = parse({ category: "", city: "   ", bio: "" });
    expect(r.success && [r.data.category, r.data.city, r.data.bio]).toEqual([null, null, null]);
  });
  it("trims optional values", () => {
    const r = parse({ category: "  Cafe " });
    expect(r.success && r.data.category).toBe("Cafe");
  });
});
