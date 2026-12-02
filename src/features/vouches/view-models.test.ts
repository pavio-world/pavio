import { describe, expect, it } from "vitest";
import type { CardProfile } from "@/features/profiles/card-profiles";
import type { ViewAsRow } from "@/features/view-as/types";
import { toEndorsementCard, toReceivedRow, toTop8Card, toWrittenRow } from "./view-models";

const profile: CardProfile = { id: "p1", handle: "amina", displayName: "Amina Otieno", dotColour: "lagoon" };
const row = (body: string | null): ViewAsRow => ({
  section: "top8",
  item_id: "v1",
  content_type: null,
  author_profile_id: "a",
  subject_profile_id: "s",
  audience: "public",
  details: null,
  body,
  top8_position: 1,
  created_at: "2026-12-01T00:00:00Z",
  expires_at: null,
  story_label_kind: null,
  story_label_text: null,
});
const written = { id: "v1", body: "Great", position: 2, createdAt: "2026-12-01T00:00:00Z" };
const received = { id: "v1", body: "Great", createdAt: "2026-12-01T00:00:00Z", hidden: true };
const FORBIDDEN = /^(hidden|audience|circle|updated)/i;
const bad = (o: object) => Object.keys(o).filter((k) => FORBIDDEN.test(k));

describe("vouch view models", () => {
  it("maps a full profile", () => {
    expect(toTop8Card(row("Hi"), profile)).toEqual({
      href: "/amina", name: "Amina Otieno", handle: "amina", dotColour: "lagoon", excerpt: "Hi",
    });
  });

  it("gives nulls for a missing profile (no name, no handle, no link)", () => {
    expect(toTop8Card(row("Hi"), null)).toMatchObject({ href: null, name: null, handle: null, dotColour: null });
    expect(toEndorsementCard(row("Hi"), null).href).toBeNull();
  });

  it("encodes the handle in the link", () => {
    expect(toTop8Card(row("x"), { ...profile, handle: "a/b?c" }).href).toBe("/a%2Fb%3Fc");
  });

  it("cuts the excerpt at 140 code points but keeps the full endorsement text", () => {
    const body = "😀".repeat(600);
    const card = toTop8Card(row(body), profile);
    expect(Array.from(card.excerpt ?? "")).toHaveLength(141);
    expect(card.excerpt?.endsWith("…")).toBe(true);
    expect(toEndorsementCard(row(body), profile).text).toBe(body);
  });

  it("keeps line breaks and markup-like text as plain strings", () => {
    const body = "a\nb <b>x</b> https://evil.test";
    expect(toEndorsementCard(row(body), profile).text).toBe(body);
    expect(toTop8Card(row(body), profile).excerpt).toBe(body);
  });

  it("gives an empty endorsement text and a null excerpt for a missing body", () => {
    expect(toEndorsementCard(row(null), profile).text).toBe("");
    expect(toTop8Card(row(null), profile).excerpt).toBeNull();
  });

  it.each(["terracotta", "cherry", "mustard", "jade", "lagoon", "violet"] as const)("passes the dot colour %s through", (c) => {
    expect(toTop8Card(row("x"), { ...profile, dotColour: c }).dotColour).toBe(c);
  });

  it("written row carries narrowed as a boolean", () => {
    expect(toWrittenRow(written, profile, true)).toMatchObject({ id: "v1", position: 2, narrowed: true, href: "/amina" });
    expect(toWrittenRow(written, null, false).narrowed).toBe(false);
  });

  it("received row carries hidden", () => {
    expect(toReceivedRow(received, profile)).toMatchObject({ hidden: true, href: "/amina" });
  });

  it("Properties 2 and 3: no model but the received row has a hidden, audience, circle or updated key", () => {
    for (const p of [profile, null]) {
      expect(bad(toTop8Card(row("x"), p))).toEqual([]);
      expect(bad(toEndorsementCard(row("x"), p))).toEqual([]);
      expect(bad(toWrittenRow(written, p, true))).toEqual([]);
      expect(bad(toReceivedRow(received, p))).toEqual(["hidden"]);
    }
  });

  it("does not copy audience from the source row into any model", () => {
    const r = { ...row("x"), audience: "circles" as const };
    expect(JSON.stringify(toTop8Card(r, profile))).not.toContain("circles");
    expect(JSON.stringify(toEndorsementCard(r, profile))).not.toContain("circles");
  });
});
