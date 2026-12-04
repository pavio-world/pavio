import { describe, expect, it } from "vitest";
import { flags } from "./flags";

describe("flags", () => {
  it("has exactly the six flags, only stories on", () => {
    expect(flags).toEqual({
      stories: true,
      groups: false,
      chat: false,
      activity: false,
      mode2006: false,
      aiThemes: false,
    });
  });
});
