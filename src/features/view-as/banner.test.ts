import { describe, expect, it } from "vitest";
import { bannerParts, bannerText } from "./banner";
import type { SimulatedViewer } from "./types";

const connection: SimulatedViewer = { kind: "connection", profileId: "p1", displayName: "Brian Otieno", handle: "brian" };
const follower: SimulatedViewer = { kind: "follower", profileId: "p2", displayName: "Zawadi Cafe Fan", handle: "zawadi" };
const stranger: SimulatedViewer = { kind: "stranger" };

describe("banner text", () => {
  it("names a stranger in both languages", () => {
    expect(bannerText(stranger, "en")).toBe("Previewing as a stranger");
    expect(bannerText(stranger, "sw")).toBe("Unahakiki kama mgeni");
  });
  it("shows the display name of a connection and a follower", () => {
    expect(bannerText(connection, "en")).toBe("Previewing as Brian Otieno");
    expect(bannerText(follower, "sw")).toBe("Unahakiki kama Zawadi Cafe Fan");
  });
  it("splits into prefix and who, with no circle data", () => {
    const parts = bannerParts(connection, "en");
    expect(parts).toEqual({ prefix: "Previewing as", who: "Brian Otieno" });
    expect(Object.keys(parts).sort()).toEqual(["prefix", "who"]);
  });
});
