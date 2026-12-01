import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTING = "11111111-1111-4111-8111-111111111111";
const CIRCLE = "22222222-2222-4222-8222-222222222222";
const PROFILE = "33333333-3333-4333-8333-333333333333";

// Chainable query builder that records the call and resolves to `result`.
let result: { error: unknown; data?: unknown[] | null } = { error: null, data: [{ id: CIRCLE }] };
const calls: { op: string; payload?: unknown }[] = [];
const builder = {
  insert: (p: unknown) => (calls.push({ op: "insert", payload: p }), Promise.resolve(result)),
  update: (p: unknown) => (calls.push({ op: "update", payload: p }), builder),
  delete: () => (calls.push({ op: "delete" }), builder),
  eq: () => builder,
  select: () => Promise.resolve(result),
};
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => builder }) }));
vi.mock("@/features/acting-as/helper", () => ({
  getActingContext: async () => ({ managed: [], acting: { profileId: ACTING } }),
}));
import { addMember, renameCircle, saveLabel } from "./actions";

beforeEach(() => {
  calls.length = 0;
  result = { error: null, data: [{ id: CIRCLE }] };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("circle actions", () => {
  it("saveLabel with the switch off sends only show_member_label", async () => {
    const r = await saveLabel({ id: CIRCLE, show: false, label: "kept" });
    expect(r).toEqual({ ok: true });
    expect(calls[0]).toEqual({ op: "update", payload: { show_member_label: false } });
  });

  it("renameCircle sends only private_name", async () => {
    await renameCircle({ id: CIRCLE, name: " cabal " });
    expect(calls[0]).toEqual({ op: "update", payload: { private_name: "cabal" } });
  });

  it("returns ok when the member is already in the circle (23505)", async () => {
    result = { error: { code: "23505", message: 'duplicate key value violates unique constraint "circle_members_circle_member_key"' } };
    expect(await addMember({ circleId: CIRCLE, profileId: PROFILE })).toEqual({ ok: true });
  });

  it("returns the not found message when no row was updated", async () => {
    result = { error: null, data: [] };
    const r = await renameCircle({ id: CIRCLE, name: "x" });
    expect(r.ok).toBe(false);
  });
});
