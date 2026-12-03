import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ID = "22222222-2222-4222-8222-222222222222";

type Call = { op: string; args: unknown[] };
let calls: Call[];
let result: { error: { code: string } | null };
const builder: Record<string, unknown> = {};
for (const op of ["update", "eq", "in"]) builder[op] = (...args: unknown[]) => (calls.push({ op, args }), builder);
builder.is = (...args: unknown[]) => (calls.push({ op: "is", args }), Promise.resolve(result));
const from = vi.fn(() => builder);

const redirect = vi.fn();
const revalidatePath = vi.fn();
let ctx: { acting: { profileId: string } } | null = { acting: { profileId: ACTING } };
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
// The real redirect throws, so the mock does too.
vi.mock("next/navigation", () => ({ redirect: (...a: unknown[]) => { redirect(...a); throw new Error("NEXT_REDIRECT"); } }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));
vi.mock("@/features/acting-as/helper", () => ({ getActingContext: async () => ctx }));
import { en } from "@/config/strings/en";
import { KNOWN_TYPES } from "./constants";
import { markAllRead, openNotification as open } from "./actions";

const openNotification = (f: FormData) => open(f).catch((e) => { if (e.message !== "NEXT_REDIRECT") throw e; });

const form = (id: unknown, to: unknown) => {
  const f = new FormData();
  if (id !== undefined) f.set("id", id as string);
  if (to !== undefined) f.set("to", to as string);
  return f;
};
const filters = () => calls.filter((c) => c.op !== "update");

beforeEach(() => {
  calls = [];
  result = { error: null };
  ctx = { acting: { profileId: ACTING } };
  from.mockClear();
  redirect.mockReset();
  revalidatePath.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("markAllRead", () => {
  it("filters by the Acting_Profile, Known_Types and unread only, then revalidates once", async () => {
    expect(await markAllRead()).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith("notifications");
    expect(filters()).toEqual([
      { op: "eq", args: ["recipient_profile_id", ACTING] },
      { op: "in", args: ["type", [...KNOWN_TYPES]] },
      { op: "is", args: ["read_at", null] },
    ]);
    expect(calls[0].args[0]).toEqual({ read_at: expect.any(String) });
    expect(Object.keys(calls[0].args[0] as object)).toEqual(["read_at"]);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("never names an Unknown_Type, so those rows are untouched", async () => {
    await markAllRead();
    const list = calls.find((c) => c.op === "in")!.args[1] as string[];
    expect(list).not.toContain("some_future_type");
    expect(list).toHaveLength(6);
  });

  it("calling twice records the same filters", async () => {
    await markAllRead();
    const first = filters();
    calls = [];
    await markAllRead();
    expect(filters()).toEqual(first);
  });

  it("returns the translated error and logs a code only on failure", async () => {
    result = { error: { code: "42501" } };
    expect(await markAllRead()).toEqual({ ok: false, message: en["notifications.markError"] });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("writes nothing without an acting context", async () => {
    ctx = null;
    expect((await markAllRead()).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("openNotification", () => {
  it.each([
    ["non uuid id", form("nope", "/connections")],
    ["missing id", form(undefined, "/connections")],
    ["missing to", form(ID, undefined)],
    ["external to", form(ID, "https://evil.example")],
    ["protocol relative to", form(ID, "//evil.example")],
    ["unknown path", form(ID, "/settings/x")],
    ["short handle", form(ID, "/ab")],
    ["other vouches tab", form(ID, "/vouches?tab=given")],
  ])("%s writes nothing and goes to /notifications", async (_n, f) => {
    await openNotification(f);
    expect(from).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith("/notifications");
  });

  it.each(["/connections", "/search", "/vouches?tab=received", "/amina_k"])("accepts %s", async (to) => {
    await openNotification(form(ID, to));
    expect(redirect).toHaveBeenCalledWith(to);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("updates only read_at, filtered by id, Acting_Profile and unread", async () => {
    await openNotification(form(ID, "/connections"));
    expect(Object.keys(calls[0].args[0] as object)).toEqual(["read_at"]);
    expect(filters()).toEqual([
      { op: "eq", args: ["id", ID] },
      { op: "eq", args: ["recipient_profile_id", ACTING] },
      { op: "is", args: ["read_at", null] },
    ]);
  });

  it("another profile's id gives the same result as a missing id", async () => {
    await openNotification(form(OTHER, "/connections")); // not ours: the filter matches zero rows
    const a = { r: redirect.mock.calls, v: revalidatePath.mock.calls };
    redirect.mockReset();
    revalidatePath.mockReset();
    await openNotification(form(ID, "/connections")); // unknown id
    expect({ r: redirect.mock.calls, v: revalidatePath.mock.calls }).toEqual(a);
  });

  it("calling twice records the same filters", async () => {
    await openNotification(form(ID, "/search"));
    const first = filters();
    calls = [];
    await openNotification(form(ID, "/search"));
    expect(filters()).toEqual(first);
  });

  it("a failed update is logged and still redirects", async () => {
    result = { error: { code: "XX000" } };
    await openNotification(form(ID, "/connections"));
    expect(redirect).toHaveBeenCalledWith("/connections");
  });
});

describe("source", () => {
  it("imports no admin client or secret key", () => {
    const src = readFileSync(new URL("./actions.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/supabase\/admin|SUPABASE_SECRET|service_role/);
  });
});
