import { describe, expect, it } from "vitest";
import { searcherIdOf } from "./searcher";

const ID = "11111111-1111-4111-8111-111111111111";
const ctx = (type: "person" | "business", profileId: string) => {
  const acting = { profileId, type, handle: "h", displayName: "H", role: type, preferredLanguage: "en" };
  return { managed: [acting], acting };
};

describe("searcherIdOf", () => {
  it("is null for a null context", () => expect(searcherIdOf(null)).toBeNull());
  it("returns a person id", () => expect(searcherIdOf(ctx("person", ID))).toBe(ID));
  it("returns a business id", () => expect(searcherIdOf(ctx("business", ID))).toBe(ID));
  it("is null for an invalid id", () => expect(searcherIdOf(ctx("person", "not-a-uuid"))).toBeNull());
});
