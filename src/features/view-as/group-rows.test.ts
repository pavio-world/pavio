import { describe, expect, it } from "vitest";
import { groupRows } from "./group-rows";
import type { ViewAsRow } from "./types";

const row = (item_id: string, section: string): ViewAsRow => ({
  section,
  item_id,
  content_type: null,
  author_profile_id: "a",
  subject_profile_id: null,
  audience: null,
  details: null,
  body: null,
  top8_position: null,
  created_at: "2026-12-02T00:00:00Z",
  expires_at: null,
  story_label_kind: null,
  story_label_text: null,
});

describe("groupRows", () => {
  it("splits the three known sections", () => {
    const g = groupRows([row("1", "content"), row("2", "top8"), row("3", "received")]);
    expect(g.content.map((r) => r.item_id)).toEqual(["1"]);
    expect(g.top8.map((r) => r.item_id)).toEqual(["2"]);
    expect(g.received.map((r) => r.item_id)).toEqual(["3"]);
    expect(g.other).toEqual([]);
  });

  it("returns empty groups for an empty list", () => {
    expect(groupRows([])).toEqual({ writing: [], gallery: [], status: [], content: [], top8: [], received: [], other: [] });
  });

  it("puts an unknown section into other", () => {
    const g = groupRows([row("1", "groups"), row("2", "")]);
    expect(g.other.map((r) => r.item_id)).toEqual(["1", "2"]);
  });

  it("keeps order inside each group and returns the same row objects", () => {
    const rows = [row("1", "content"), row("2", "top8"), row("3", "content"), row("4", "x"), row("5", "content")];
    const g = groupRows(rows);
    expect(g.content.map((r) => r.item_id)).toEqual(["1", "3", "5"]);
    expect(g.content[0]).toBe(rows[0]);
  });

  it("loses no row", () => {
    const rows = [row("1", "content"), row("2", "x"), row("3", "received"), row("4", "top8")];
    const g = groupRows(rows);
    expect(g.writing.length + g.gallery.length + g.status.length + g.content.length + g.top8.length + g.received.length + g.other.length).toBe(rows.length);
  });

  it("splits content rows by writing, gallery and status; stories stay in content", () => {
    const typed = (id: string, content_type: ViewAsRow["content_type"]) => ({ ...row(id, "content"), content_type });
    const g = groupRows([typed("1", "writing"), typed("2", "gallery"), typed("3", "status"), typed("4", "story"), typed("5", "writing")]);
    expect(g.writing.map((r) => r.item_id)).toEqual(["1", "5"]);
    expect(g.gallery.map((r) => r.item_id)).toEqual(["2"]);
    expect(g.status.map((r) => r.item_id)).toEqual(["3"]);
    expect(g.content.map((r) => r.item_id)).toEqual(["4"]);
  });
});
