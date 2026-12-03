import { describe, expect, it } from "vitest";
import { newObjectName, targetEdge } from "./image";

describe("image kinds", () => {
  it("resizes story images to 2048 and writing to 1600", () => {
    expect(targetEdge("story")).toBe(2048);
    expect(targetEdge("gallery")).toBe(2048);
    expect(targetEdge("status")).toBe(2048);
    expect(targetEdge("writing")).toBe(1600);
  });

  it("names a story file <profile>/story/<uuid>.webp", () => {
    expect(newObjectName("p1", "story")).toMatch(/^p1\/story\/[0-9a-f-]{36}\.webp$/);
  });
});
