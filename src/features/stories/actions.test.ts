import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const CIRCLE = "44444444-4444-4444-8444-444444444444";

const state = vi.hoisted(() => ({ flag: true }));
let ctx: unknown = { managed: [], acting: { profileId: ACTING } };
let rows: unknown[] = [];
let rowsOk = true;
let rpcRes: { error: unknown } = { error: null };
const calls: { op: string; args?: unknown }[] = [];
const rpc = vi.fn(async (name: string, args: unknown) => (calls.push({ op: `rpc:${name}`, args }), rpcRes));
const upload = vi.fn(async (path: string) => (calls.push({ op: "upload", args: path }), { error: null }));
let removeRes: { error: unknown } = { error: null };
const remove = vi.fn(async (paths: string[]) => (calls.push({ op: "remove", args: paths }), removeRes));
let mine: { id: string; imagePath: string | null } | null = null;
let deleted: { id: string }[] = [];
const eqs: [string, unknown][] = [];
const del = () => {
  calls.push({ op: "delete" });
  const q: Record<string, unknown> = {
    eq: (k: string, v: unknown) => (eqs.push([k, v]), q),
    select: async () => ({ data: deleted, error: null }),
  };
  return q;
};

vi.mock("@/config/flags", () => ({
  flags: {
    get stories() {
      return state.flag;
    },
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/features/acting-as/helper", () => ({ getActingContext: async () => ctx }));
vi.mock("@/features/profiles/page-rows", () => ({
  getPageRows: async () => (rowsOk ? { ok: true, rows } : { ok: false }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc, from: () => ({ delete: del }), storage: { from: () => ({ upload, remove }) } }),
}));
vi.mock("./queries", () => ({
  getMyStoryForEdit: async (id: string, acting: string) => (calls.push({ op: "load", args: [id, acting] }), mine),
}));
vi.mock("@/features/content/storage", async (orig) => ({
  ...(await orig<typeof import("@/features/content/storage")>()),
  removeUnreferenced: vi.fn(async () => {}),
}));

import { revalidatePath } from "next/cache";
import { removeUnreferenced } from "@/features/content/storage";
import { createStory, deleteStory } from "./actions";

const future = new Date(Date.now() + 3_600_000).toISOString();
const stories = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    item_id: `s${i}`,
    content_type: "story",
    expires_at: future,
    created_at: new Date(Date.now() - i * 1000).toISOString(),
  }));

let png: Uint8Array;
beforeAll(async () => {
  png = new Uint8Array(
    await sharp({ create: { width: 40, height: 40, channels: 3, background: "#888" } }).png().toBuffer(),
  );
});

const form = (o: Record<string, string | string[]> = {}, file?: File) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ audience: "connections", ...o }))
    for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  if (file) fd.set("photo", file);
  return fd;
};
const img = () => new File([png as BlobPart], "a.png", { type: "image/png" });
const rpcCalls = () => calls.filter((c) => c.op.startsWith("rpc:"));
const run = async (fd: FormData) => {
  try {
    return await createStory(fd);
  } catch (e) {
    return { redirect: (e as Error).message };
  }
};

beforeEach(() => {
  calls.length = 0;
  state.flag = true;
  ctx = { managed: [], acting: { profileId: ACTING } };
  rows = [];
  rowsOk = true;
  rpcRes = { error: null };
  removeRes = { error: null };
  mine = null;
  deleted = [];
  eqs.length = 0;
  vi.mocked(removeUnreferenced).mockClear();
  vi.mocked(revalidatePath).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createStory", () => {
  it("refuses neither text nor photo with the friendly message", async () => {
    const r = await run(form());
    expect(r).toMatchObject({ ok: false, message: "Add a photo or a line of text." });
    expect(calls).toHaveLength(0);
  });

  it("refuses text of 0 and 281 characters, accepts 280", async () => {
    expect(await run(form({ text: "" }))).toMatchObject({ ok: false });
    expect(await run(form({ text: "a".repeat(281) }))).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
    expect(await run(form({ text: "a".repeat(280) }))).toEqual({ redirect: "REDIRECT /home" });
  });

  it("refuses a background outside the fixed list", async () => {
    expect(await run(form({ text: "x", background: "neon" }))).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });

  it("refuses circles with no ids", async () => {
    expect(await run(form({ text: "x", audience: "circles" }))).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });

  it("gives a generic message for a circle the owner does not own", async () => {
    rpcRes = { error: { code: "PT422", message: "audience.circle_not_owned" } };
    const r = (await run(form({ text: "x", audience: "circles", circleIds: [CIRCLE] }))) as { message: string };
    expect(r.message).toBe("Choose at least one circle.");
    expect(r.message).not.toContain(CIRCLE);
  });

  it("allows the 10th story at 9 active and refuses at 10 before touching a file", async () => {
    rows = stories(9);
    expect(await run(form({ text: "x" }))).toEqual({ redirect: "REDIRECT /home" });
    calls.length = 0;
    rows = stories(10);
    const r = await run(form({ text: "x" }, img()));
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining("10 active stories") });
    expect(calls).toHaveLength(0);
  });

  it("does not count expired stories toward the cap", async () => {
    rows = [...stories(9), { ...stories(1)[0], item_id: "old", expires_at: new Date(Date.now() - 1000).toISOString() }];
    expect(await run(form({ text: "x" }))).toEqual({ redirect: "REDIRECT /home" });
  });

  it("stores nothing for a bad file type or an oversize file", async () => {
    const bad = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])], "a.png");
    expect(await run(form({ text: "x" }, bad))).toMatchObject({ ok: false });
    const big = new File([new Uint8Array(4 * 1024 * 1024)], "b.png");
    expect(await run(form({ text: "x" }, big))).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });

  it("removes the uploaded file when the database write fails", async () => {
    rpcRes = { error: { code: "XX000", message: "boom" } };
    const r = await run(form({}, img()));
    expect(r).toMatchObject({ ok: false });
    const up = calls.find((c) => c.op === "upload")!.args as string;
    expect(calls.find((c) => c.op === "remove")?.args).toEqual([up]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("sends the Acting_Profile as owner, a story path, and no expiry or extra writes", async () => {
    const r = await run(form({ text: "hi", background: "ink" }, img()));
    expect(r).toEqual({ redirect: "REDIRECT /home" });
    expect(rpcCalls()).toHaveLength(1);
    const a = rpcCalls()[0].args as Record<string, unknown> & { p_details: Record<string, string> };
    expect(a.p_owner).toBe(ACTING);
    expect(a.p_type).toBe("story");
    expect(a.p_details.image_path).toMatch(new RegExp(`^${ACTING}/story/`));
    expect(JSON.stringify(a)).not.toMatch(/expires|created_at|owner_profile/);
    expect(a.p_owner).not.toBe(OTHER);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("does nothing when the flag is off", async () => {
    state.flag = false;
    expect(await run(form({ text: "x" }, img()))).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
  });
});

describe("deleteStory", () => {
  const ID = "55555555-5555-4555-8555-555555555555";

  it("gives one identical message for a bad id, a missing story and another profile's story", async () => {
    const bad = await deleteStory({ id: "nope" });
    mine = null; // missing and not owned both read as null
    const missing = await deleteStory({ id: ID });
    mine = { id: ID, imagePath: null };
    deleted = []; // owned at read, gone at delete (race or not owned)
    const raced = await deleteStory({ id: ID });
    expect(bad).toEqual(missing);
    expect(missing).toEqual(raced);
    expect(bad).toEqual({ ok: false, message: "That item is no longer available." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("filters the delete by id, owner and story type", async () => {
    mine = { id: ID, imagePath: null };
    deleted = [{ id: ID }];
    expect(await deleteStory({ id: ID })).toEqual({ ok: true });
    expect(eqs).toEqual(
      expect.arrayContaining([["id", ID], ["owner_profile_id", ACTING], ["content_type", "story"]]),
    );
    expect(removeUnreferenced).toHaveBeenCalledOnce();
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("still reports deleted when the file removal fails, logging the name only", async () => {
    mine = { id: ID, imagePath: `${ACTING}/story/a.webp` };
    deleted = [{ id: ID }];
    removeRes = { error: { name: "StorageError", message: "secret detail" } };
    expect(await deleteStory({ id: ID })).toEqual({ ok: true });
    expect(calls.find((c) => c.op === "remove")?.args).toEqual([`${ACTING}/story/a.webp`]);
    expect(console.error).toHaveBeenCalledWith("storage remove failed:", "StorageError");
  });

  it("changes nothing when the flag is off", async () => {
    state.flag = false;
    mine = { id: ID, imagePath: null };
    const r = await deleteStory({ id: ID });
    expect(r).toMatchObject({ ok: false });
    expect(calls).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
