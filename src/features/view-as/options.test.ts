import { describe, expect, it } from "vitest";
import type { RelationshipRow } from "@/features/relationships/queries";
import { buildViewerOptions } from "./options";

const row = (
  id: string,
  over: Partial<RelationshipRow> = {},
): RelationshipRow => ({
  relationship_id: `r-${id}`,
  type: "connection",
  direction: "incoming",
  status: "accepted",
  other_profile_id: id,
  other_handle: `h${id}`,
  other_display_name: id,
  other_type: "person",
  created_at: "2026-12-02T00:00:00Z",
  ...over,
});
const ids = (rows: RelationshipRow[], t: "person" | "business") =>
  buildViewerOptions(rows, t).map((o) => o.profileId);

describe("buildViewerOptions", () => {
  it("person: keeps accepted connections only", () => {
    const rows = [
      row("acc"),
      row("pen", { status: "pending" }),
      row("dec", { status: "declined" }),
      row("out", { type: "follow", direction: "outgoing" }),
    ];
    expect(buildViewerOptions(rows, "person")).toEqual([
      { profileId: "acc", kind: "connection", displayName: "acc", handle: "hacc" },
    ]);
  });

  it("business: adds incoming followers, drops pending requests", () => {
    const rows = [
      row("con", { other_type: "business" }),
      row("fol", { type: "follow" }),
      row("pen", { status: "pending" }),
    ];
    const opts = buildViewerOptions(rows, "business");
    expect(opts.map((o) => [o.profileId, o.kind])).toEqual([
      ["con", "connection"],
      ["fol", "follower"],
    ]);
  });

  it("drops an incoming follow on a person page", () => {
    expect(ids([row("fol", { type: "follow" })], "person")).toEqual([]);
  });

  it("keeps the first row per profile", () => {
    const rows = [row("a", { other_display_name: "First" }), row("a", { other_display_name: "Second" })];
    const opts = buildViewerOptions(rows, "person");
    expect(opts).toHaveLength(1);
    expect(opts[0].displayName).toBe("First");
  });

  it("orders by display name, then profile id", () => {
    const rows = [
      row("z", { other_display_name: "Brian" }),
      row("b", { other_display_name: "Brian" }),
      row("m", { other_display_name: "Amina" }),
    ];
    expect(ids(rows, "person")).toEqual(["m", "b", "z"]);
  });

  it("gives an empty list when nobody is eligible", () => {
    expect(buildViewerOptions([], "person")).toEqual([]);
    expect(buildViewerOptions([], "business")).toEqual([]);
  });
});
