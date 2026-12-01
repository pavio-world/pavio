import { describe, expect, it, vi } from "vitest";

const set = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set, get: () => undefined, getAll: () => [] }) }));

import { setLanguage } from "./actions";

const form = (v: string) => {
  const f = new FormData();
  f.set("lang", v);
  return f;
};

describe("setLanguage", () => {
  it("writes the cookie for a valid language", async () => {
    expect(await setLanguage(null, form("sw"))).toEqual({ ok: true });
    expect(set).toHaveBeenCalledWith("pavio_lang", "sw", expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }));
  });
  it("rejects an invalid language and writes nothing", async () => {
    set.mockClear();
    const r = await setLanguage(null, form("fr"));
    expect(r.ok).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });
});
