import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BACKGROUND_CLASSES,
  BACKGROUND_NAMES,
  DEFAULT_BACKGROUND,
  backgroundClassOf,
} from "./background";

const designSystem = readFileSync(".kiro/steering/design-system.md", "utf8").toUpperCase();

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("story backgrounds", () => {
  it("uses design-system colours with >= 4.5:1 contrast for every name", () => {
    for (const name of BACKGROUND_NAMES) {
    const cls = BACKGROUND_CLASSES[name];
    const bg = /bg-\[(#[0-9A-F]{6})\]/i.exec(cls)?.[1];
    const fg = /text-\[(#[0-9A-F]{6})\]/i.exec(cls)?.[1];
    expect(bg && fg).toBeTruthy();
    expect(designSystem).toContain(bg!.toUpperCase());
    expect(designSystem).toContain(fg!.toUpperCase());
    expect(ratio(bg!, fg!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("returns the default class for an unknown or missing value", () => {
    const def = BACKGROUND_CLASSES[DEFAULT_BACKGROUND];
    for (const v of ["neon", "", null, undefined, 7]) expect(backgroundClassOf(v)).toBe(def);
    expect(backgroundClassOf("ink")).toBe(BACKGROUND_CLASSES.ink);
  });
});
