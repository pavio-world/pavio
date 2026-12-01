import { describe, expect, it } from "vitest";
import { flags } from "./flags";

describe("flags", () => {
  it("has exactly the six flags, all off", () => {
    expect(flags).toEqual({
      stories: false,
      groups: false,
      chat: false,
      activity: false,
      mode2006: false,
      aiThemes: false,
    });
  });
});
