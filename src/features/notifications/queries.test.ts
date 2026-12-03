import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Recording fake of the Supabase builder; the chain resolves to `result`.
let result: { data: unknown; error: unknown } = { data: [], error: null };
const calls: [string, unknown[]][] = [];
const froms: string[] = [];
const builder: Record<string, unknown> = {};
for (const m of ["select", "eq", "in", "is", "order", "limit", "or"]) {
  builder[m] = (...args: unknown[]) => {
    calls.push([m, args]);
    return builder;
  };
}
builder.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (t: string) => {
      froms.push(t);
      return builder;
    },
  }),
}));

const { listNotifications, getUnreadCount } = await import("./queries");
const { KNOWN_TYPES, PAGE_SIZE, BADGE_CAP } = await import("./constants");

const AMINA = "11111111-1111-4111-8111-111111111111";
const BRIAN = "22222222-2222-4222-8222-222222222222";
const CURSOR = { createdAt: "2026-12-01T10:00:00.123456+00:00", id: "33333333-3333-4333-8333-333333333333" };

const of = (m: string) => calls.filter(([n]) => n === m).map(([, a]) => a);
const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), type: "profile_viewed", actor_profile_id: null, data: {}, read_at: null, created_at: "x" }));

afterEach(() => {
  calls.length = 0;
  froms.length = 0;
  result = { data: [], error: null };
  vi.restoreAllMocks();
});

describe("listNotifications", () => {
  it.each([AMINA, BRIAN])("filters exactly the acting profile and the six types (%s)", async (id) => {
    await listNotifications(id, null);
    expect(froms).toEqual(["notifications"]);
    expect(of("select")).toEqual([["id, type, actor_profile_id, data, read_at, created_at"]]);
    expect(of("eq")).toEqual([["recipient_profile_id", id]]);
    expect(of("in")).toEqual([["type", [...KNOWN_TYPES]]]);
    expect(of("order")).toEqual([["created_at", { ascending: false }], ["id", { ascending: false }]]);
    expect(of("limit")).toEqual([[PAGE_SIZE + 1]]);
    expect(of("or")).toEqual([]);
  });

  it("adds the or filter when a cursor exists", async () => {
    await listNotifications(AMINA, CURSOR);
    expect(of("or")).toEqual([[`created_at.lt.${CURSOR.createdAt},and(created_at.eq.${CURSOR.createdAt},id.lt.${CURSOR.id})`]]);
  });

  it("hasMore is true only when the extra row came back", async () => {
    result = { data: rows(PAGE_SIZE), error: null };
    expect(await listNotifications(AMINA, null)).toMatchObject({ ok: true, hasMore: false });
    result = { data: rows(PAGE_SIZE + 1), error: null };
    const r = await listNotifications(AMINA, null);
    expect(r).toMatchObject({ ok: true, hasMore: true });
    if (r.ok) expect(r.rows).toHaveLength(PAGE_SIZE);
  });

  it("returns ok false on error and logs the code only", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    result = { data: null, error: { code: "42501", message: "secret detail" } };
    expect(await listNotifications(AMINA, null)).toEqual({ ok: false });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("secret detail");
    expect(JSON.stringify(spy.mock.calls)).toContain("42501");
  });
});

describe("getUnreadCount", () => {
  it.each([AMINA, BRIAN])("one bounded unread query for %s", async (id) => {
    result = { data: rows(3), error: null };
    expect(await getUnreadCount(id)).toBe(3);
    expect(froms).toEqual(["notifications"]);
    expect(of("select")).toEqual([["id"]]);
    expect(of("eq")).toEqual([["recipient_profile_id", id]]);
    expect(of("in")).toEqual([["type", [...KNOWN_TYPES]]]);
    expect(of("is")).toEqual([["read_at", null]]);
    expect(of("limit")).toEqual([[BADGE_CAP + 1]]);
  });

  it("returns null on error and logs no message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    result = { data: null, error: { code: "08006", message: "secret detail" } };
    expect(await getUnreadCount(AMINA)).toBeNull();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("secret detail");
  });
});
