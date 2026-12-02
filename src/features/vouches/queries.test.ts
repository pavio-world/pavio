import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// One chainable builder; every method records itself and the chain resolves to `result`.
let result: { data: unknown; error: unknown } = { data: [], error: null };
const calls: [string, unknown[]][] = [];
const builder: Record<string, unknown> = {};
for (const m of ["select", "eq", "not", "order"]) {
  builder[m] = (...args: unknown[]) => {
    calls.push([m, args]);
    return builder;
  };
}
builder.maybeSingle = () => Promise.resolve(result);
builder.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
const from = vi.fn(() => builder);
const rpc = vi.fn(async () => result);
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from, rpc }) }));

const q = await import("./queries");

const AUTHOR = "11111111-1111-4111-8111-111111111111";
const SUBJECT = "22222222-2222-4222-8222-222222222222";
const VOUCH = "33333333-3333-4333-8333-333333333333";

const selects = () => calls.filter(([m]) => m === "select").map(([, a]) => String(a[0]));
const eqs = () => calls.filter(([m]) => m === "eq").map(([, a]) => a);

afterEach(() => {
  calls.length = 0;
  from.mockClear();
  rpc.mockClear();
  result = { data: [], error: null };
  vi.restoreAllMocks();
});

describe("vouches reads select granted columns only", () => {
  it("never names audience, hidden_by_subject or updated_at", async () => {
    await q.getWrittenVouches(AUTHOR);
    await q.getFeaturedIds(AUTHOR);
    await q.getVouchForEdit(VOUCH, AUTHOR);
    await q.findMyVouchAbout(AUTHOR, SUBJECT);
    expect(selects().length).toBe(4);
    for (const s of selects()) expect(s).not.toMatch(/audience|hidden_by_subject|updated_at/);
    for (const c of from.mock.calls) expect(c).toEqual(["vouches"]);
  });

  it("filters by the author, and by the subject for findMyVouchAbout", async () => {
    await q.getWrittenVouches(AUTHOR);
    expect(eqs()).toEqual([["author_profile_id", AUTHOR]]);
    calls.length = 0;
    await q.getVouchForEdit(VOUCH, AUTHOR);
    expect(eqs()).toEqual([["id", VOUCH], ["author_profile_id", AUTHOR]]);
    calls.length = 0;
    await q.findMyVouchAbout(AUTHOR, SUBJECT);
    expect(eqs()).toEqual([["author_profile_id", AUTHOR], ["subject_profile_id", SUBJECT]]);
  });

  it("maps rows to camel case", async () => {
    result = {
      data: [{ id: VOUCH, subject_profile_id: SUBJECT, body: "b", top8_position: 2, created_at: "t" }],
      error: null,
    };
    expect(await q.getWrittenVouches(AUTHOR)).toEqual([
      { id: VOUCH, subjectId: SUBJECT, body: "b", position: 2, createdAt: "t" },
    ]);
  });

  it("throws on a database error", async () => {
    result = { data: null, error: { code: "42501" } };
    await expect(q.getWrittenVouches(AUTHOR)).rejects.toEqual({ code: "42501" });
  });
});

describe("rpc reads", () => {
  it("getVouchAudience calls item_audience", async () => {
    result = { data: [{ audience: "circles", circle_ids: ["c1"] }], error: null };
    expect(await q.getVouchAudience(VOUCH)).toEqual({ audience: "circles", circleIds: ["c1"] });
    expect(rpc).toHaveBeenCalledWith("item_audience", { p_item_id: VOUCH });
    expect(from).not.toHaveBeenCalled();
  });

  it("getReceivedVouches is the only source of hidden, newest first", async () => {
    result = {
      data: [
        { vouch_id: "a", author_profile_id: AUTHOR, body: "x", created_at: "2026-01-01", hidden_by_subject: true },
        { vouch_id: "b", author_profile_id: AUTHOR, body: "y", created_at: "2026-02-01", hidden_by_subject: false },
      ],
      error: null,
    };
    const out = await q.getReceivedVouches(SUBJECT);
    expect(rpc).toHaveBeenCalledWith("my_received_vouches", { p_subject: SUBJECT });
    expect(out.map((v) => [v.id, v.hidden])).toEqual([["b", false], ["a", true]]);
    expect(from).not.toHaveBeenCalled();
    for (const fn of [q.getWrittenVouches, q.getFeaturedIds]) {
      expect(JSON.stringify(await fn(AUTHOR))).not.toContain("hidden");
    }
  });
});

describe("getVouchState", () => {
  const page = { id: SUBJECT, type: "person" as const };
  const signedOut = { kind: "signed_out" as const };
  const onboarded = (managedIds: string[], actingType: "person" | "business" = "person") => ({
    kind: "onboarded" as const,
    actingId: AUTHOR,
    actingType,
    managedIds,
  });

  it("makes no read for a signed out viewer, a managed page or business to person", async () => {
    expect((await q.getVouchState(signedOut, page, null)).state).toBe("sign_in");
    expect((await q.getVouchState(onboarded([AUTHOR, SUBJECT]), page, null)).state).toBe("none");
    expect((await q.getVouchState(onboarded([AUTHOR], "business"), page, null)).state).toBe("none");
    expect(from).not.toHaveBeenCalled();
  });

  it("makes no read on a prefetch", async () => {
    await q.getVouchState(onboarded([AUTHOR]), page, null, { prefetch: true });
    expect(from).not.toHaveBeenCalled();
  });

  it("returns edit with the id when the author already vouched", async () => {
    result = { data: { id: VOUCH }, error: null };
    expect(await q.getVouchState(onboarded([AUTHOR]), page, null)).toEqual({ state: "edit", vouchId: VOUCH });
  });

  it("returns vouch for an accepted connection with no vouch yet", async () => {
    result = { data: null, error: null };
    const rel = { type: "connection" as const, direction: "outgoing" as const, status: "accepted" as const };
    expect(await q.getVouchState(onboarded([AUTHOR]), page, rel)).toEqual({ state: "vouch", vouchId: null });
  });
});

describe("logging", () => {
  it("a route logging a thrown read error holds only a scope and a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { logDbError } = await import("@/lib/supabase/errors");
    result = { data: null, error: { code: "42501", message: "SECRET-TEXT" } };
    try {
      await q.getWrittenVouches(AUTHOR);
    } catch (e) {
      logDbError("vouches.written", e as { code?: string });
    }
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain("vouches.written");
    expect(logged).toContain("42501");
    expect(logged).not.toContain("SECRET-TEXT");
  });
});
