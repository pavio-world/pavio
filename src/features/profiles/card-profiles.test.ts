import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const inFn = vi.fn();
const select = vi.fn(() => ({ in: inFn }));
const from = vi.fn(() => ({ select }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({ from })) }));

const { getCardProfiles } = await import("./card-profiles");

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

afterEach(() => {
  inFn.mockReset();
  select.mockClear();
  from.mockClear();
  vi.restoreAllMocks();
});

describe("getCardProfiles", () => {
  it("makes one .in call on exactly the four public columns", async () => {
    inFn.mockResolvedValue({ data: [], error: null });
    await getCardProfiles([A, B]);
    expect(from).toHaveBeenCalledWith("profiles");
    expect(select).toHaveBeenCalledWith("id, handle, display_name, dot_colour");
    expect(inFn).toHaveBeenCalledTimes(1);
    expect(inFn).toHaveBeenCalledWith("id", [A, B]);
  });

  it("returns an empty map without a query for an empty list", async () => {
    const out = await getCardProfiles([]);
    expect(out.size).toBe(0);
    expect(from).not.toHaveBeenCalled();
  });

  it("returns a map keyed by id with camel case fields", async () => {
    inFn.mockResolvedValue({
      data: [{ id: A, handle: "amina", display_name: "Amina", dot_colour: "jade" }],
      error: null,
    });
    const out = await getCardProfiles([A, B]);
    expect([...out.keys()]).toEqual([A]);
    expect(out.get(A)).toEqual({ id: A, handle: "amina", displayName: "Amina", dotColour: "jade" });
  });

  it("returns an empty map on error and logs only a scope and a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    inFn.mockResolvedValue({ data: null, error: { code: "42501", message: "SECRET-DB-TEXT" } });
    const out = await getCardProfiles([A]);
    expect(out.size).toBe(0);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain("profiles.cards");
    expect(logged).toContain("42501");
    expect(logged).not.toContain("SECRET-DB-TEXT");
  });
});
