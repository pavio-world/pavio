import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";
import { ProfileHeader, type HeaderProfile } from "@/features/profiles/profile-header";

vi.mock("@/config/flags", () => ({ flags: { stories: true } }));
vi.mock("./queries", () => ({ getMySeenStoryIds: vi.fn() }));

import { resolveProfileRing } from "./profile-ring";

const NOW = "2026-12-01T12:00:00.000Z";
const story = (over: Partial<ViewAsRow> = {}) =>
  ({ item_id: "s1", content_type: "story", created_at: "2026-12-01T10:00:00Z", expires_at: "2026-12-02T10:00:00Z", ...over }) as ViewAsRow;
const base = { now: NOW, pageId: "page", viewerId: null as string | null };
const profile = {
  id: "page", type: "person", handle: "amina", display_name: "Amina", dot_colour: "terracotta", business_details: null,
  city: null, country: null,
} as unknown as HeaderProfile;
const header = (ring: "none" | "unseen" | "seen") =>
  renderToStaticMarkup(createElement(ProfileHeader, { profile, counts: { connections: 0, followers: 0 }, lang: "en", ring }));

describe("profile story ring", () => {
  it("public story, signed out: ring, linked, and no seen read", async () => {
    const readSeen = vi.fn();
    const ring = await resolveProfileRing({ ...base, rows: [story()], readSeen });
    expect(ring).toBe("unseen");
    expect(readSeen).not.toHaveBeenCalled();
    const html = header(ring);
    expect(html).toContain('href="/amina/stories"');
    expect(html).toContain("aria-label");
  });

  it("connections story, signed out: rows hold none, no ring, header identical to no story", async () => {
    const readSeen = vi.fn();
    const hidden = await resolveProfileRing({ ...base, rows: [], readSeen });
    const missing = await resolveProfileRing({ ...base, rows: [], readSeen });
    expect(hidden).toBe("none");
    expect(header(hidden)).toBe(header(missing));
    expect(header("none")).not.toContain("/stories");
    expect(readSeen).not.toHaveBeenCalled();
  });

  it("expired owner story: no ring, no seen read", async () => {
    const readSeen = vi.fn();
    const ring = await resolveProfileRing({
      ...base, viewerId: "page", rows: [story({ expires_at: "2026-12-01T12:00:00.000Z" })], readSeen,
    });
    expect(ring).toBe("none");
    expect(readSeen).not.toHaveBeenCalled();
  });

  it("owner and managed owner see seen ring without a seen read", async () => {
    const readSeen = vi.fn();
    expect(await resolveProfileRing({ ...base, viewerId: "page", rows: [story()], readSeen })).toBe("seen");
    expect(await resolveProfileRing({ ...base, viewerId: "other", managedIds: ["page"], rows: [story()], readSeen })).toBe("seen");
    expect(readSeen).not.toHaveBeenCalled();
  });

  it("onboarded non-owner reads seen once for active ids only", async () => {
    const readSeen = vi.fn().mockResolvedValue(new Set(["s1"]));
    const ring = await resolveProfileRing({
      ...base, viewerId: "v", rows: [story(), story({ item_id: "old", expires_at: "2026-11-01T00:00:00Z" })], readSeen,
    });
    expect(ring).toBe("seen");
    expect(readSeen).toHaveBeenCalledTimes(1);
    expect(readSeen).toHaveBeenCalledWith("v", ["s1"]);
  });
});
