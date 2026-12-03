import { describe, expect, it } from "vitest";
import { previewState } from "./preview-state";
import type { SimulatedViewer, ViewAsRow } from "./types";

const row = (section: string): ViewAsRow => ({
  section, item_id: "i", content_type: "writing", author_profile_id: "a", subject_profile_id: null,
  audience: null, details: {}, body: null, top8_position: null, created_at: "2026-01-01T00:00:00Z",
  expires_at: null, story_label_kind: null, story_label_text: null,
});
const stranger: SimulatedViewer = { kind: "stranger" };
const connection: SimulatedViewer = { kind: "connection", profileId: "p1", displayName: "B", handle: "b" };
const follower: SimulatedViewer = { kind: "follower", profileId: "p2", displayName: "F", handle: "f" };

describe("previewState", () => {
  it("gives the viewer kind when there are rows", () => {
    const rows = [row("content"), row("top8")];
    for (const viewer of [stranger, connection, follower]) {
      const s = previewState({ viewer, rows });
      expect(s.kind).toBe(viewer.kind);
      if (s.kind !== "error") expect(s.groups.writing).toHaveLength(1);
    }
  });
  it("gives empty for no rows, with empty groups", () => {
    const s = previewState({ viewer: stranger, rows: [] });
    expect(s).toMatchObject({ kind: "empty", viewer: stranger });
    if (s.kind === "empty") expect(s.groups).toEqual({ writing: [], gallery: [], status: [], content: [], top8: [], received: [], other: [] });
  });
  it("gives error for an error key", () => {
    expect(previewState({ viewer: connection, errorKey: "error.generic" })).toEqual({
      kind: "error", messageKey: "error.generic", viewer: connection,
    });
  });
});
