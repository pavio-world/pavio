import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({ rpc })) }));

const { getPageRows } = await import("./page-rows");

const OWNER = "11111111-1111-4111-8111-111111111111";
const VIEWER = "22222222-2222-4222-8222-222222222222";

afterEach(() => {
  rpc.mockReset();
  vi.restoreAllMocks();
});

describe("getPageRows", () => {
  it("forwards the rows untouched and in order", async () => {
    const rows = [{ section: "top8", item_id: "b" }, { section: "received", item_id: "a" }];
    rpc.mockResolvedValue({ data: rows, error: null });
    const out = await getPageRows(OWNER, VIEWER);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("page_items", { p_owner: OWNER, p_viewer: VIEWER });
    expect(out).toEqual({ ok: true, rows });
    expect(out.ok && out.rows[0]).toBe(rows[0]);
  });

  it("passes null for a signed out viewer", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await getPageRows(OWNER, null);
    expect(rpc).toHaveBeenCalledWith("page_items", { p_owner: OWNER, p_viewer: null });
  });

  it("returns ok false on error and logs only a scope and a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "SECRET-DB-TEXT" } });
    expect(await getPageRows(OWNER, VIEWER)).toEqual({ ok: false });
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain("profile.rows");
    expect(logged).toContain("42501");
    expect(logged).not.toContain("SECRET-DB-TEXT");
  });

  it("Property 5 (unit half): with prefetch the rpc is never called", async () => {
    expect(await getPageRows(OWNER, VIEWER, { prefetch: true })).toEqual({ ok: true, rows: [] });
    expect(await getPageRows(OWNER, null, { prefetch: true })).toEqual({ ok: true, rows: [] });
    expect(rpc).not.toHaveBeenCalled();
  });
});
