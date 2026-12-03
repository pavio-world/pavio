import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { ButtonViewer } from "@/features/relationships/button-state";
import { recordView, shouldRecordView } from "./record-view";

const AMINA = "11111111-1111-4111-8111-111111111111";
const BRIAN = "22222222-2222-4222-8222-222222222222";
const CAFE = "33333333-3333-4333-8333-333333333333";

const onboarded = (actingId: string, managedIds: string[], actingType: "person" | "business" = "person"): ButtonViewer => ({
  kind: "onboarded",
  actingId,
  actingType,
  managedIds,
});

describe("shouldRecordView", () => {
  const cases: [string, ButtonViewer, string, boolean, { viewerId: string } | null][] = [
    ["signed out", { kind: "signed_out" }, AMINA, false, null],
    ["not onboarded", { kind: "needs_setup" }, AMINA, false, null],
    ["own page", onboarded(BRIAN, [BRIAN]), BRIAN, false, null],
    ["managed page", onboarded(BRIAN, [BRIAN, CAFE]), CAFE, false, null],
    ["prefetch", onboarded(BRIAN, [BRIAN]), AMINA, true, null],
    ["onboarded viewer on another profile", onboarded(BRIAN, [BRIAN]), AMINA, false, { viewerId: BRIAN }],
    ["business acting profile", onboarded(CAFE, [BRIAN, CAFE], "business"), AMINA, false, { viewerId: CAFE }],
  ];
  it.each(cases)("%s", (_n, viewer, pageProfileId, prefetch, expected) => {
    expect(shouldRecordView({ viewer, pageProfileId, prefetch })).toEqual(expected);
  });
});

describe("recordView", () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => spy.mockClear());

  const fake = (run: () => unknown) => {
    const rpc = vi.fn(async () => run());
    return { client: { rpc } as unknown as Parameters<typeof recordView>[0], rpc };
  };

  it("calls the rpc with viewer and viewed and logs nothing on success", async () => {
    const { client, rpc } = fake(() => ({ error: null }));
    await expect(recordView(client, BRIAN, AMINA)).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("record_profile_view", { p_viewer: BRIAN, p_viewed: AMINA });
    expect(spy).not.toHaveBeenCalled();
  });

  it("swallows own_page without logging", async () => {
    const { client } = fake(() => ({ error: { code: "PT422", message: "profile_view.own_page" } }));
    await recordView(client, BRIAN, BRIAN);
    expect(spy).not.toHaveBeenCalled();
  });

  it("logs any other error by code only", async () => {
    const message = "secret text for @amina Amina Wanjiru";
    const { client } = fake(() => ({ error: { code: "42501", message } }));
    await recordView(client, BRIAN, AMINA);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("[db] notifications.record_view", "42501");
  });

  it("logs only the error name when the call throws", async () => {
    const { client } = fake(() => {
      throw new TypeError("boom for @amina Amina Wanjiru");
    });
    await expect(recordView(client, BRIAN, AMINA)).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith("[db] notifications.record_view", "TypeError");
  });

  it("never prints a message, handle or name", async () => {
    const { client } = fake(() => {
      throw new Error("amina Amina Wanjiru");
    });
    await recordView(client, BRIAN, AMINA);
    const { client: c2 } = fake(() => ({ error: { code: "XX000", message: "amina Amina Wanjiru" } }));
    await recordView(c2, BRIAN, AMINA);
    const printed = JSON.stringify(spy.mock.calls).toLowerCase();
    expect(printed).not.toContain("amina");
    expect(printed).not.toContain("wanjiru");
  });
});
