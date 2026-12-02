import { describe, expect, it } from "vitest";
import type {
  ButtonPage,
  ButtonRelationship,
  ButtonViewer,
} from "@/features/relationships/button-state";
import { decideVouchButton } from "./button-state";

const person = (managedIds: string[] = ["me"]): ButtonViewer => ({
  kind: "onboarded",
  actingId: "me",
  actingType: "person",
  managedIds,
});
const business = (managedIds: string[] = ["me"]): ButtonViewer => ({
  kind: "onboarded",
  actingId: "me",
  actingType: "business",
  managedIds,
});
const personPage: ButtonPage = { id: "p1", type: "person" };
const businessPage: ButtonPage = { id: "b1", type: "business" };
const connected: ButtonRelationship = {
  type: "connection",
  direction: "outgoing",
  status: "accepted",
};
const pending: ButtonRelationship = {
  type: "connection",
  direction: "outgoing",
  status: "pending",
};
const follow = (direction: "outgoing" | "incoming"): ButtonRelationship => ({
  type: "follow",
  direction,
  status: "accepted",
});

describe("decideVouchButton", () => {
  it("row 1: signed out gives sign_in", () => {
    expect(decideVouchButton({ kind: "signed_out" }, personPage, null, null)).toBe("sign_in");
  });
  it("row 2: not onboarded gives none", () => {
    expect(decideVouchButton({ kind: "needs_setup" }, personPage, connected, "v1")).toBe("none");
  });
  it("row 3: a managed page gives none", () => {
    expect(decideVouchButton(person(["me", "p1"]), personPage, connected, null)).toBe("none");
  });
  it("row 4: business to person gives none", () => {
    expect(decideVouchButton(business(), personPage, connected, null)).toBe("none");
  });
  it("row 5: an existing vouch gives edit", () => {
    expect(decideVouchButton(person(), personPage, null, "v1")).toBe("edit");
  });
  it("row 6: person to connected person gives vouch", () => {
    expect(decideVouchButton(person(), personPage, connected, null)).toBe("vouch");
  });
  it("row 7: business to connected business gives vouch", () => {
    expect(decideVouchButton(business(), businessPage, connected, null)).toBe("vouch");
  });
  it("row 8: person to followed business gives vouch", () => {
    expect(decideVouchButton(person(), businessPage, follow("outgoing"), null)).toBe("vouch");
  });
  it("row 9: no relationship gives none", () => {
    expect(decideVouchButton(person(), personPage, null, null)).toBe("none");
  });

  it("a managed page beats an existing vouch", () => {
    expect(decideVouchButton(person(["me", "p1"]), personPage, connected, "v1")).toBe("none");
  });
  it("an existing vouch beats eligibility", () => {
    expect(decideVouchButton(person(), personPage, null, "v1")).toBe("edit");
    expect(decideVouchButton(person(), businessPage, null, "v1")).toBe("edit");
  });
  it("a pending connection gives none", () => {
    expect(decideVouchButton(person(), personPage, pending, null)).toBe("none");
  });
  it("a business to a person gives none even with an existing vouch", () => {
    expect(decideVouchButton(business(), personPage, null, "v1")).toBe("none");
  });
  it("a person to a business with no follow gives none", () => {
    expect(decideVouchButton(person(), businessPage, null, null)).toBe("none");
  });
  it("an incoming follow gives none", () => {
    expect(decideVouchButton(person(), businessPage, follow("incoming"), null)).toBe("none");
  });
  it("signed in but not onboarded gives none", () => {
    expect(decideVouchButton({ kind: "needs_setup" }, businessPage, follow("outgoing"), null)).toBe("none");
  });
});
