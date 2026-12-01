import { describe, expect, it } from "vitest";
import { groupRelationships } from "./group";
import type { RelationshipRow } from "./queries";

const row = (
  id: string,
  over: Partial<RelationshipRow> = {},
): RelationshipRow => ({
  relationship_id: id,
  type: "connection",
  direction: "incoming",
  status: "pending",
  other_profile_id: `o-${id}`,
  other_handle: `h${id}`,
  other_display_name: id,
  other_type: "person",
  created_at: "2026-12-02T00:00:00Z",
  ...over,
});

const ids = (rs: RelationshipRow[]) => rs.map((r) => r.relationship_id);

describe("groupRelationships", () => {
  it("puts each kind of row in its group", () => {
    const g = groupRelationships(
      [
        row("in"),
        row("out", { direction: "outgoing" }),
        row("acc", { status: "accepted" }),
        row("fol", { type: "follow", status: "accepted" }),
        row("ing", { type: "follow", status: "accepted", direction: "outgoing" }),
      ],
      "person",
    );
    expect(ids(g.incoming)).toEqual(["in"]);
    expect(ids(g.sent)).toEqual(["out"]);
    expect(ids(g.connections)).toEqual(["acc"]);
    expect(ids(g.followers)).toEqual(["fol"]);
    expect(ids(g.following)).toEqual(["ing"]);
  });

  it("drops an incoming declined connection", () => {
    const g = groupRelationships([row("d", { status: "declined" })], "person");
    expect(Object.values(g).flat()).toHaveLength(0);
  });

  it("treats an outgoing declined request like a pending one", () => {
    const g = groupRelationships(
      [row("d", { direction: "outgoing", status: "declined" })],
      "person",
    );
    expect(ids(g.sent)).toEqual(["d"]);
  });

  it("fills followers only for a business and following only for a person", () => {
    const biz = groupRelationships(
      [row("f", { type: "follow", status: "accepted" })],
      "business",
    );
    expect(biz.followers).toHaveLength(1);
    expect(biz.following).toHaveLength(0);
    const per = groupRelationships(
      [row("g", { type: "follow", status: "accepted", direction: "outgoing" })],
      "person",
    );
    expect(per.following).toHaveLength(1);
    expect(per.followers).toHaveLength(0);
  });
});
