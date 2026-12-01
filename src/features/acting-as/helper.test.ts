import { describe, expect, it } from "vitest";
import { pickActingProfile, type Managed } from "./helper";

const person: Managed = {
  profileId: "11111111-1111-4111-8111-111111111111",
  type: "person",
  handle: "amina",
  displayName: "Amina",
  role: "person",
  preferredLanguage: "en",
};
const business: Managed = {
  profileId: "22222222-2222-4222-8222-222222222222",
  type: "business",
  handle: "javacafe",
  displayName: "Java Cafe",
  role: "owner",
  preferredLanguage: "en",
};
const managed = [business, person];

describe("pickActingProfile", () => {
  it("returns the person for a forged id", () => {
    expect(pickActingProfile(managed, "33333333-3333-4333-8333-333333333333")).toBe(person);
  });

  it.each(["not-a-uuid", ""])("returns the person for the malformed value %j", (value) => {
    expect(pickActingProfile(managed, value)).toBe(person);
  });

  it("returns the person for a missing cookie", () => {
    expect(pickActingProfile(managed, undefined)).toBe(person);
  });

  it("returns the business for a valid business id", () => {
    expect(pickActingProfile(managed, business.profileId)).toBe(business);
  });
});
