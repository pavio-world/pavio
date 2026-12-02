import { describe, expect, it } from "vitest";
import type { ViewerOption } from "../types";
import { buildCircleFilter } from "./circle-filter";

const opt = (id: string, kind: ViewerOption["kind"] = "connection"): ViewerOption => ({
  profileId: id,
  kind,
  displayName: id,
  handle: `h${id}`,
});
const circle = (id: string, name: string, all = false) => ({
  id,
  private_name: name,
  is_all_followers: all,
});
const member = (circle_id: string, member_profile_id: string) => ({ circle_id, member_profile_id });

describe("buildCircleFilter", () => {
  const options = [opt("a"), opt("b"), opt("f1", "follower"), opt("f2", "follower")];
  const circles = [
    circle("uuid-1", "the cabal"),
    circle("uuid-2", "family"),
    circle("uuid-3", "ignored", true),
    circle("uuid-4", "empty"),
  ];
  const members = [
    member("uuid-1", "a"),
    member("uuid-1", "b"),
    member("uuid-1", "gone"), // not an Eligible_Viewer
    member("uuid-2", "a"),
  ];
  const out = buildCircleFilter(circles, members, options, "All followers");

  it("uses positional keys and no circle uuid", () => {
    expect(out.map((e) => e.key)).toEqual(["c0", "c1", "c2", "c3"]);
    expect(JSON.stringify(out)).not.toContain("uuid-");
  });

  it("labels with the private name, or the translated label for all followers", () => {
    expect(out.map((e) => e.label)).toEqual(["the cabal", "family", "All followers", "empty"]);
  });

  it("limits ordinary circle members to Eligible_Viewers", () => {
    expect(out[0].memberIds).toEqual(["a", "b"]);
  });

  it("gives the all followers circle the follower ids", () => {
    expect(out[2].memberIds).toEqual(["f1", "f2"]);
  });

  it("keeps an empty circle", () => {
    expect(out[3].memberIds).toEqual([]);
  });

  it("lists a profile in several circles in each, once in options", () => {
    expect(out[0].memberIds).toContain("a");
    expect(out[1].memberIds).toContain("a");
    expect(options.filter((o) => o.profileId === "a")).toHaveLength(1);
  });
});
