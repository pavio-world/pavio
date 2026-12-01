import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const update = vi.fn();
const eq = vi.fn();
const select = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => ({ update }) }) }));
vi.mock("@/features/acting-as/helper", () => ({
  getActingContext: async () => ({ managed: [], acting: { profileId: ACTING, type: "person", handle: "amina" } }),
}));

import { en } from "@/config/strings/en";
import { updatePerson } from "./actions";

function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ displayName: "Amina", bio: "", tags: "Nutritionist, nutritionist", ...extra })) f.set(k, v);
  return f;
}

beforeEach(() => {
  update.mockReset().mockReturnValue({ eq });
  eq.mockReset().mockReturnValue({ select });
  select.mockReset().mockResolvedValue({ data: [{ id: ACTING }], error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("updatePerson", () => {
  it("sends only the three columns for the context's profile and ignores a browser id", async () => {
    const r = await updatePerson(null, form({ id: "evil", profileId: "evil", handle: "evil" }));
    expect(update).toHaveBeenCalledWith({ display_name: "Amina", bio: null, what_i_do: ["nutritionist"] });
    expect(eq).toHaveBeenCalledWith("id", ACTING);
    expect(r?.saved).toEqual({ handle: "amina" });
  });

  it("returns error.generic when no row was updated", async () => {
    select.mockResolvedValue({ data: [], error: null });
    expect((await updatePerson(null, form()))?.formError).toBe(en["error.generic"]);
  });

  it("shows the tag message on the tag field for profiles_what_i_do_valid", async () => {
    select.mockResolvedValue({ data: null, error: { code: "23514", message: 'violates check constraint "profiles_what_i_do_valid"' } });
    expect((await updatePerson(null, form()))?.fieldErrors?.tags).toBe(en["edit.error.tags"]);
  });

  it("rejects 21 tags without calling the database", async () => {
    const tags = Array.from({ length: 21 }, (_, i) => `t${i}`).join(",");
    expect((await updatePerson(null, form({ tags })))?.fieldErrors?.tags).toBe(en["edit.error.tags"]);
    expect(update).not.toHaveBeenCalled();
  });
});
