import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const TARGET = "22222222-2222-4222-8222-222222222222";
const rpc = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/features/acting-as/helper", () => ({
  getActingContext: async () => ({ managed: [], acting: { profileId: ACTING } }),
}));
import { en } from "@/config/strings/en";
import { sendRequest } from "./actions";

beforeEach(() => {
  rpc.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("relationship actions", () => {
  it("returns the generic message for a non uuid id without calling the database", async () => {
    const r = await sendRequest({ targetId: "nope", kind: "follow" });
    expect(r).toEqual({ ok: false, message: en["error.generic"] });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("uses the context's profile id as the acting profile and ignores extra input", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await sendRequest({ targetId: TARGET, kind: "connection", actingId: "evil" } as never);
    expect(r).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("request_relationship", { p_from: ACTING, p_to: TARGET, p_type: "connection" });
  });

  it("maps PT409 relationship.exists to the exists message", async () => {
    rpc.mockResolvedValue({ error: { code: "PT409", message: "relationship.exists" } });
    const r = await sendRequest({ targetId: TARGET, kind: "connection" });
    expect(r).toEqual({ ok: false, message: en["relationship.error.exists"] });
  });
});
