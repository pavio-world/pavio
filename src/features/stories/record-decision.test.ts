import { describe, expect, it } from "vitest";
import { shouldRecordStoryView } from "./record-decision";

const onboarded = { kind: "onboarded", actingId: "me", managedIds: ["me", "biz"] } as const;
const base = { viewer: onboarded, ownerId: "other", isPreview: false, isPrefetch: false };

describe("shouldRecordStoryView", () => {
  it("records for an onboarded non-owner", () => {
    expect(shouldRecordStoryView(base)).toEqual({ viewerId: "me" });
  });
  it("does not record when signed out", () => {
    expect(shouldRecordStoryView({ ...base, viewer: { kind: "signed_out" } })).toBeNull();
  });
  it("does not record for the acting owner", () => {
    expect(shouldRecordStoryView({ ...base, ownerId: "me" })).toBeNull();
  });
  it("does not record for a managed profile that owns the story", () => {
    expect(shouldRecordStoryView({ ...base, ownerId: "biz" })).toBeNull();
  });
  it("does not record in Preview", () => {
    expect(shouldRecordStoryView({ ...base, isPreview: true })).toBeNull();
  });
  it("does not record for a Prefetch_Request", () => {
    expect(shouldRecordStoryView({ ...base, isPrefetch: true })).toBeNull();
  });
});
