import { describe, expect, it } from "vitest";
import type { RelationshipRow } from "@/features/relationships/queries";
import { pickCandidates, prefillLabel, shownLabel } from "./label";

const row = (id: string, type: "connection" | "follow", status: RelationshipRow["status"]) =>
  ({ other_profile_id: id, type, status }) as RelationshipRow;

describe("prefillLabel", () => {
  it("uses the stored label when it has text, else the fallback", () => {
    expect(prefillLabel("Family", "the cabal")).toBe("Family");
    expect(prefillLabel("  ", "the cabal")).toBe("the cabal");
    expect(prefillLabel(null, "the cabal")).toBe("the cabal");
  });
});

describe("shownLabel", () => {
  it("is null when the switch is off", () => {
    expect(shownLabel(false, "Family")).toBeNull();
  });
  it("is the label only when it has text", () => {
    expect(shownLabel(true, "Family")).toBe("Family");
    expect(shownLabel(true, " ")).toBeNull();
    expect(shownLabel(true, null)).toBeNull();
  });
});

describe("pickCandidates", () => {
  const rows = [
    row("a", "connection", "accepted"),
    row("b", "connection", "pending"),
    row("c", "follow", "accepted"),
    row("d", "connection", "accepted"),
  ];
  it("offers accepted connections for a person, minus members", () => {
    expect(pickCandidates(rows, "person", new Set(["d"])).map((r) => r.other_profile_id)).toEqual(["a"]);
  });
  it("adds follow rows for a business", () => {
    expect(pickCandidates(rows, "business", new Set()).map((r) => r.other_profile_id)).toEqual(["a", "c", "d"]);
  });
});
