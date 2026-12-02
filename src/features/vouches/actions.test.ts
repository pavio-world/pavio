import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const SUBJECT = "22222222-2222-4222-8222-222222222222";
const VOUCH = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";
const C2 = "55555555-5555-4555-8555-555555555555";

type Res = { error: unknown; data?: unknown[] | null };
let res: Res = { error: null, data: [{ id: VOUCH }] };
let rpcRes: Res = { error: null };
let ctx: unknown = { managed: [], acting: { profileId: ACTING } };
let current: unknown = { id: VOUCH, subjectId: SUBJECT, body: "old", position: null, createdAt: "" };
let audience: unknown = { audience: "public", circleIds: [] };
const log: { op: string; payload?: unknown; eq?: [string, unknown][] }[] = [];
const eqs: [string, unknown][] = [];

const builder = {
  update: (p: unknown) => (log.push({ op: "update", payload: p, eq: eqs }), builder),
  delete: () => (log.push({ op: "delete", eq: eqs }), builder),
  eq: (c: string, v: unknown) => (eqs.push([c, v]), builder),
  select: () => Promise.resolve(res),
};
const rpc = vi.fn(async (name: string, args: unknown) => (log.push({ op: `rpc:${name}`, payload: args }), rpcRes));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => builder, rpc }) }));
vi.mock("@/features/acting-as/helper", () => ({ getActingContext: async () => ctx }));
vi.mock("@/features/profiles/card-profiles", () => ({
  getCardProfiles: async (ids: string[]) => new Map(ids.map((id) => [id, { id, handle: "amina" }])),
}));
vi.mock("./queries", () => ({
  getVouchForEdit: async () => current,
  getVouchAudience: async () => audience,
}));
import { revalidatePath } from "next/cache";
import { createVouch, deleteVouch, updateVouch } from "./actions";

const form = (o: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  return fd;
};
const create = (extra: Record<string, string | string[]> = {}) =>
  form({ subjectId: SUBJECT, body: "great", audience: "public", ...extra });
const edit = (extra: Record<string, string | string[]> = {}) =>
  form({ vouchId: VOUCH, body: "old", audience: "public", ...extra });
const dbCalls = () => log.length;

beforeEach(() => {
  log.length = 0;
  eqs.length = 0;
  res = { error: null, data: [{ id: VOUCH }] };
  rpcRes = { error: null };
  ctx = { managed: [], acting: { profileId: ACTING } };
  current = { id: VOUCH, subjectId: SUBJECT, body: "old", position: null, createdAt: "" };
  audience = { audience: "public", circleIds: [] };
  vi.mocked(revalidatePath).mockClear();
  rpc.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createVouch", () => {
  it("makes no call for bad input, signed out or not onboarded", async () => {
    expect((await createVouch(create({ body: "  " }))).ok).toBe(false);
    ctx = null;
    expect((await createVouch(create())).ok).toBe(false);
    expect(dbCalls()).toBe(0);
  });

  it("calls create_vouch once with the acting profile, then redirects to the subject page", async () => {
    await expect(createVouch(create({ p_author: "evil" }))).rejects.toThrow("REDIRECT /amina?vouch=sent");
    expect(log).toEqual([
      { op: "rpc:create_vouch", payload: { p_author: ACTING, p_subject: SUBJECT, p_body: "great", p_audience: "public" } },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/vouches");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("passes circle ids only for the circles audience", async () => {
    await expect(createVouch(create({ audience: "circles", circleIds: [C1] }))).rejects.toThrow("REDIRECT");
    expect(log[0].payload).toMatchObject({ p_audience: "circles", p_circle_ids: [C1] });
    expect((await createVouch(create({ audience: "circles" }))).ok).toBe(false);
  });

  it("maps the one-vouch-per-subject constraint to kind exists and does not redirect", async () => {
    rpcRes = { error: { code: "23505", message: 'violates unique constraint "vouches_author_subject_key"' } };
    const r = await createVouch(create());
    expect(r).toMatchObject({ ok: false, kind: "exists" });
    expect(console.error).toHaveBeenCalledWith("[db] vouches.create", "23505");
  });
});

describe("updateVouch", () => {
  it("makes no call when nothing changed, then redirects", async () => {
    await expect(updateVouch(edit())).rejects.toThrow("REDIRECT /amina?vouch=saved");
    expect(dbCalls()).toBe(0);
  });

  it("treats the same circles in another order as unchanged", async () => {
    audience = { audience: "circles", circleIds: [C1, C2] };
    await expect(updateVouch(edit({ audience: "circles", circleIds: [C2, C1] }))).rejects.toThrow("REDIRECT");
    expect(dbCalls()).toBe(0);
  });

  it("updates the body first, filtered to the author, then the audience with the full list", async () => {
    await expect(updateVouch(edit({ body: "new", audience: "circles", circleIds: [C1, C2] }))).rejects.toThrow("REDIRECT");
    expect(log.map((l) => l.op)).toEqual(["update", "rpc:set_item_audience"]);
    expect(log[0].payload).toEqual({ body: "new" });
    expect(eqs).toContainEqual(["author_profile_id", ACTING]);
    expect(log[1].payload).toEqual({ p_item_id: VOUCH, p_audience: "circles", p_circle_ids: [C1, C2] });
  });

  it("stops at the first failure and does not touch the audience", async () => {
    res = { error: { code: "23514", message: "vouches_body_length" } };
    const r = await updateVouch(edit({ body: "new", audience: "connections" }));
    expect(r.ok).toBe(false);
    expect(log.map((l) => l.op)).toEqual(["update"]);
    expect(revalidatePath).toHaveBeenCalledWith("/vouches");
  });

  it("returns the mapped error when the audience call fails after the body saved", async () => {
    rpcRes = { error: { code: "PT422", message: "content.circles_required" } };
    const r = await updateVouch(edit({ body: "new", audience: "connections" }));
    expect(r).toMatchObject({ ok: false });
    expect(log.map((l) => l.op)).toEqual(["update", "rpc:set_item_audience"]);
  });

  it("gives gone for a missing vouch or a body update that touched no row", async () => {
    current = null;
    expect(await updateVouch(edit())).toMatchObject({ ok: false, kind: "gone" });
    current = { id: VOUCH, subjectId: SUBJECT, body: "old" };
    res = { error: null, data: [] };
    expect(await updateVouch(edit({ body: "new" }))).toMatchObject({ ok: false, kind: "gone" });
    expect(log.map((l) => l.op)).toEqual(["update"]);
  });
});

describe("deleteVouch", () => {
  it("deletes filtered to the acting author", async () => {
    expect(await deleteVouch({ vouchId: VOUCH })).toEqual({ ok: true });
    expect(log[0].op).toBe("delete");
    expect(eqs).toEqual([["id", VOUCH], ["author_profile_id", ACTING]]);
    expect(revalidatePath).toHaveBeenCalledWith("/vouches");
  });

  it("gives gone when no row was deleted", async () => {
    res = { error: null, data: [] };
    expect(await deleteVouch({ vouchId: VOUCH })).toMatchObject({ ok: false, kind: "gone" });
  });

  it("makes no call for a bad id or no acting profile", async () => {
    expect((await deleteVouch({ vouchId: "x" })).ok).toBe(false);
    ctx = null;
    expect((await deleteVouch({ vouchId: VOUCH })).ok).toBe(false);
    expect(dbCalls()).toBe(0);
  });
});

describe("silence", () => {
  it("never writes to notifications or messages and logs only a scope and a code", async () => {
    res = { error: { code: "XX000", message: "secret vouch text" } };
    await deleteVouch({ vouchId: VOUCH });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret");
    expect(log.every((l) => l.op === "delete")).toBe(true);
  });
});
