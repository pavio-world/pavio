import { describe, expect, it } from "vitest";
import { GenericCard } from "./generic-card";
import { lookupRenderer, RENDERERS, type Registry } from "./registry";

const custom = () => null;
const registry: Registry = { writing: custom, top8: custom };

describe("lookupRenderer", () => {
  it("returns a registered entry by content type and by section name", () => {
    expect(lookupRenderer("content", "writing", registry)).toBe(custom);
    expect(lookupRenderer("top8", null, registry)).toBe(custom);
  });

  it("falls back to the GenericCard for a key with no entry", () => {
    expect(lookupRenderer("content", "gallery", registry)).toBe(GenericCard);
    expect(lookupRenderer("received", null, registry)).toBe(GenericCard);
  });

  it("falls back to the GenericCard for an unknown content type or section", () => {
    expect(lookupRenderer("content", "poll" as never, registry)).toBe(GenericCard);
    expect(lookupRenderer("content", null, registry)).toBe(GenericCard);
    expect(lookupRenderer("mystery", "writing", registry)).toBe(GenericCard);
  });

  it("registers nothing in this spec", () => {
    expect(RENDERERS).toEqual({});
    expect(lookupRenderer("content", "writing")).toBe(GenericCard);
  });
});
