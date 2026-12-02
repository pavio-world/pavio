import { describe, expect, it } from "vitest";
import { viewAsErrorKey } from "./error-key";

const SECRET = "SECRET-DB-TEXT";

describe("viewAsErrorKey", () => {
  it("maps view_as.not_owner", () => {
    expect(viewAsErrorKey({ code: "PT403", message: `view_as.not_owner ${SECRET}` })).toBe("viewAs.error.notOwner");
  });
  it("gives the generic key for an unknown error", () => {
    expect(viewAsErrorKey({ code: "XX000", message: SECRET })).toBe("error.generic");
    expect(viewAsErrorKey(null)).toBe("error.generic");
  });
  it("gives the generic key for alreadyDone and redirectHome", () => {
    expect(viewAsErrorKey({ code: "23505", message: "circle_members_circle_member_key" })).toBe("error.generic");
    expect(viewAsErrorKey({ code: "23505", message: "profiles_owner_user_uq" })).toBe("error.generic");
  });
  it("never returns the input message", () => {
    for (const e of [{ code: "PT403", message: `view_as.not_owner ${SECRET}` }, { code: "x", message: SECRET }]) {
      expect(viewAsErrorKey(e)).not.toContain(SECRET);
    }
  });
});
