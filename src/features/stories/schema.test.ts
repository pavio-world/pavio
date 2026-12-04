import { describe, expect, it } from "vitest";
import { readStoryForm, storySchema } from "./schema";

const base = { audience: "connections" };
const ok = (v: unknown, photo = false) => storySchema(photo).safeParse(v).success;
const id = "6f1c1f0e-8a52-4c1e-9d0b-2f4f3a7c9b11";

describe("storySchema", () => {
  it("accepts text only", () => expect(ok({ ...base, text: "hello" })).toBe(true));
  it("accepts photo only (flag from the action)", () => expect(ok(base, true)).toBe(true));
  it("accepts both", () => expect(ok({ ...base, text: "hi", background: "ink" }, true)).toBe(true));
  it("refuses neither", () => expect(ok(base)).toBe(false));
  it("refuses empty and whitespace text without a photo", () => {
    expect(ok({ ...base, text: "" })).toBe(false);
    expect(ok({ ...base, text: "  \n " })).toBe(false);
  });
  it("trims and counts code points: 280 ok, 281 refused", () => {
    expect(ok({ ...base, text: "😀".repeat(280) })).toBe(true);
    expect(ok({ ...base, text: "😀".repeat(281) })).toBe(false);
    expect(ok({ ...base, text: ` ${"a".repeat(280)} ` })).toBe(true);
  });
  it("refuses an unknown background", () =>
    expect(ok({ ...base, text: "x", background: "neon" })).toBe(false));
  it("requires at least one circle id for circles", () => {
    expect(ok({ audience: "circles", text: "x", circleIds: [] })).toBe(false);
    expect(ok({ audience: "circles", text: "x", circleIds: [id] })).toBe(true);
  });
  it("reads the form", () => {
    const fd = new FormData();
    fd.set("text", "yo");
    fd.set("audience", "circles");
    fd.append("circleIds", id);
    expect(storySchema(false).safeParse(readStoryForm(fd)).success).toBe(true);
  });
});
