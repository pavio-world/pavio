import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const NEW_ID = "33333333-3333-4333-8333-333333333333";
const rpc = vi.fn();
const redirect = vi.fn((path: string) => {
  throw new Error(`redirect:${path}`);
});
const switchActing = vi.fn<(id: string) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
vi.mock("next/navigation", () => ({ redirect: (p: string) => redirect(p) }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/features/acting-as/actions", () => ({ switchActingProfile: (id: string) => switchActing(id) }));
vi.mock("@/features/acting-as/helper", () => ({
  getActingContext: async () => ({ managed: [], acting: { profileId: ACTING } }),
}));

import { en } from "@/config/strings/en";
import { createBusiness } from "./actions";

function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  const base = { handle: "kahawa", displayName: "Kahawa", category: "", city: "", bio: "", dotColour: "jade", ...extra };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
}

beforeEach(() => {
  rpc.mockReset();
  redirect.mockClear();
  switchActing.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createBusiness", () => {
  it("passes the context's acting id, ignores a browser value, then switches and redirects", async () => {
    rpc.mockResolvedValue({ data: NEW_ID, error: null });
    await expect(createBusiness(null, form({ actingId: "evil", p_acting: "evil" }))).rejects.toThrow("redirect:/kahawa");
    expect(rpc).toHaveBeenCalledWith("create_business", {
      p_acting: ACTING,
      p_handle: "kahawa",
      p_display_name: "Kahawa",
      p_category: null,
      p_city: null,
      p_bio: null,
      p_dot_colour: "jade",
    });
    expect(switchActing).toHaveBeenCalledWith(NEW_ID);
  });

  it("returns the limitReached message for business.limit_reached", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PT422", message: "business.limit_reached" } });
    const r = await createBusiness(null, form());
    expect(r?.formError).toBe(en["business.error.limitReached"]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("puts a taken handle on the handle field and does not call the database for bad input", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "23505", message: 'duplicate key "profiles_handle_uq"' } });
    expect((await createBusiness(null, form()))?.fieldErrors?.handle).toBe(en["onboarding.handleTaken"]);
    rpc.mockClear();
    expect((await createBusiness(null, form({ city: "x".repeat(81) })))?.fieldErrors?.city).toBe(en["business.error.cityLength"]);
    expect(rpc).not.toHaveBeenCalled();
  });
});
