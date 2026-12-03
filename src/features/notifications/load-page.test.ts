import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const list = vi.fn();
vi.mock("./queries", () => ({ listNotifications: (...a: unknown[]) => list(...a) }));
vi.mock("@/features/profiles/card-profiles", () => ({ getCardProfiles: async () => new Map() }));

const { loadNotificationsPage } = await import("./load-page");

const AMINA = "11111111-1111-4111-8111-111111111111";
const BRIAN = "22222222-2222-4222-8222-222222222222";
const ID1 = "33333333-3333-4333-8333-333333333333";
const ID2 = "44444444-4444-4444-8444-444444444444";
const T1 = "2026-12-01T10:00:00.123456+00:00";
const T2 = "2026-12-01T09:00:00.654321+00:00";

const raw = (id: string, type: string, created_at: string) => ({
  id,
  type,
  actor_profile_id: null,
  data: { count: 3 },
  read_at: null,
  created_at,
});

beforeEach(() => list.mockReset());

describe("loadNotificationsPage", () => {
  it("leaves an Unknown_Type row out", async () => {
    list.mockResolvedValue({
      ok: true,
      hasMore: false,
      rows: [raw(ID1, "weekly_search_appearances", T1), raw(ID2, "mystery", T2)],
    });
    const r = await loadNotificationsPage(AMINA, "amina", undefined);
    expect(r.ok && r.shown.map((x) => x.id)).toEqual([ID1]);
  });

  it("gives the first page for a malformed before", async () => {
    list.mockResolvedValue({ ok: true, hasMore: false, rows: [] });
    await loadNotificationsPage(AMINA, "amina", "x),or(");
    expect(list).toHaveBeenCalledWith(AMINA, null);
  });

  it("builds Older from the last shown row, encoded", async () => {
    list.mockResolvedValue({
      ok: true,
      hasMore: true,
      rows: [raw(ID1, "weekly_search_appearances", T1), raw(ID2, "weekly_search_appearances", T2)],
    });
    const r = await loadNotificationsPage(AMINA, "amina", undefined);
    expect(r.ok && r.olderHref).toBe(`/notifications?before=${encodeURIComponent(`${T2},${ID2}`)}`);
  });

  it("has no Older link without more rows", async () => {
    list.mockResolvedValue({ ok: true, hasMore: false, rows: [raw(ID1, "weekly_search_appearances", T1)] });
    const r = await loadNotificationsPage(AMINA, "amina", undefined);
    expect(r.ok && r.olderHref).toBeNull();
  });

  it("queries with the Acting_Profile id of each profile", async () => {
    list.mockResolvedValue({ ok: true, hasMore: false, rows: [] });
    await loadNotificationsPage(AMINA, "amina", undefined);
    await loadNotificationsPage(BRIAN, "brian", undefined);
    expect(list.mock.calls.map((c) => c[0])).toEqual([AMINA, BRIAN]);
  });

  it("reports a failed query", async () => {
    list.mockResolvedValue({ ok: false });
    expect(await loadNotificationsPage(AMINA, "amina", undefined)).toEqual({ ok: false });
  });
});
