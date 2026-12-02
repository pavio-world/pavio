import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchRequest } from "./params";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ rpc })),
}));
const { runSearch } = await import("./query");
const { createClient } = await import("@/lib/supabase/server");

const base: SearchRequest = {
  query: "ab",
  type: "all",
  city: null,
  page: 1,
  touched: true,
};
const ID = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  rpc.mockReset();
  vi.mocked(createClient).mockClear();
  vi.restoreAllMocks();
});

describe("runSearch", () => {
  it("makes no database call for a short query", async () => {
    for (const query of ["", "a", " a ", "a "]) {
      expect(await runSearch({ ...base, query }, null)).toEqual({ ok: true, rows: [] });
    }
    expect(createClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("makes exactly one call with the expected arguments for ab", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await runSearch(base, null);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("search_directory", {
      p_query: "ab",
      p_limit: 20,
      p_offset: 0,
    });
  });

  it("sends the searcher key only when passed", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await runSearch(base, ID);
    expect(rpc.mock.calls[0][1]).toHaveProperty("p_searcher", ID);
    await runSearch(base, null);
    expect(rpc.mock.calls[1][1]).not.toHaveProperty("p_searcher");
  });

  it("returns the rows unchanged", async () => {
    const rows = [{ profile_id: ID, handle: "amina" }];
    rpc.mockResolvedValue({ data: rows, error: null });
    const result = await runSearch(base, null);
    expect(result.ok && result.rows).toBe(rows);
  });

  it("maps PT422 search.bad_page to badPage", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { code: "PT422", message: "search.bad_page" } });
    expect(await runSearch({ ...base, page: 50 }, null)).toEqual({ ok: false, kind: "badPage" });
  });

  it("maps any other error to generic", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const error of [
      { code: "PT422", message: "something.else" },
      { code: "42501", message: "search.bad_page" },
      { code: "XX000", message: "boom" },
    ]) {
      rpc.mockResolvedValue({ data: null, error });
      expect(await runSearch(base, null)).toEqual({ ok: false, kind: "generic" });
    }
  });

  // Property 3
  it("never logs or returns the query, city or searcher id", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const request: SearchRequest = { ...base, query: "secretquery", city: "Nairobi" };
    rpc.mockResolvedValue({
      data: null,
      error: { code: "XX000", message: `failed for secretquery in Nairobi by ${ID}` },
    });
    const result = await runSearch(request, ID);
    const seen = JSON.stringify([spy.mock.calls, result]);
    for (const secret of ["secretquery", "Nairobi", ID]) expect(seen).not.toContain(secret);
    expect(spy).toHaveBeenCalled();
  });
});
