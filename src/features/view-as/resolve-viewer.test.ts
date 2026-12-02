import { describe, expect, it } from "vitest";
import { resolveViewer, simulatedViewerId } from "./resolve-viewer";
import type { ViewerOption } from "./types";

const CON = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
const FOL = "7a1d9e2c-8b3f-4c5d-a6e7-0f1b2c3d4e5f";
const UPPER = "AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE";
const NOT_OPTION = [
  "9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", // pending, declined, outgoing follow
  "1b2c3d4e-5f6a-4b7c-8d9e-0a1b2c3d4e5f", // own id
  "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f", // other managed profile
];

const options: ViewerOption[] = [
  { profileId: CON, kind: "connection", displayName: "Brian", handle: "brian" },
  { profileId: FOL, kind: "follower", displayName: "Zawadi", handle: "zawadi" },
  { profileId: UPPER.toLowerCase(), kind: "connection", displayName: "Upper", handle: "upper" },
];
const stranger = { viewer: { kind: "stranger" }, invalid: false };
const invalid = { viewer: { kind: "stranger" }, invalid: true };

describe("resolveViewer", () => {
  it("returns the option object for an accepted connection", () => {
    const r = resolveViewer(CON, options);
    expect(r).toEqual({ viewer: options[0], invalid: false });
    expect(r.viewer).toBe(options[0]);
  });
  it("returns the option for a business follower", () => {
    expect(resolveViewer(FOL, options).viewer).toBe(options[1]);
  });
  it("matches an upper case uuid and returns the stored id", () => {
    const r = resolveViewer(UPPER, options);
    expect(r.invalid).toBe(false);
    expect(simulatedViewerId(r.viewer)).toBe(UPPER.toLowerCase());
  });
  it("gives the stranger with no notice for an absent or empty value", () => {
    expect(resolveViewer(undefined, options)).toEqual(stranger);
    expect(resolveViewer("", options)).toEqual(stranger);
  });
  it.each([
    ["unknown uuid", NOT_OPTION[0]],
    ["pending, declined or outgoing follow id", NOT_OPTION[0]],
    ["the acting profile's own id", NOT_OPTION[1]],
    ["another managed profile's id", NOT_OPTION[2]],
    ["malformed value", "not-a-uuid"],
    ["array value", [CON, FOL]],
    ["number", 5],
    ["null", null],
  ])("gives the stranger with a notice for %s", (_n, raw) => {
    expect(resolveViewer(raw, options)).toEqual(invalid);
  });
});

describe("simulatedViewerId", () => {
  it("is null for a stranger and the profile id for an option", () => {
    expect(simulatedViewerId({ kind: "stranger" })).toBeNull();
    expect(simulatedViewerId(options[0])).toBe(CON);
  });
});
