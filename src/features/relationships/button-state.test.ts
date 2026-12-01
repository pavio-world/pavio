import { describe, expect, it } from "vitest";
import {
  decideButton,
  type ButtonRelationship,
  type ButtonViewer,
  type ProfileType,
} from "./button-state";

const person = (id = "p1") => ({ id, type: "person" as const });
const business = (id = "b1") => ({ id, type: "business" as const });

const as = (
  actingType: ProfileType,
  managedIds: string[] = ["me"],
): ButtonViewer => ({ kind: "onboarded", actingId: "me", actingType, managedIds });

const rel = (
  type: "connection" | "follow",
  direction: "outgoing" | "incoming",
  status: "pending" | "accepted" | "declined",
): ButtonRelationship => ({ type, direction, status });

describe("decideButton", () => {
  it("signed out gives sign_in, whatever the relationship (2.2, 2.13)", () => {
    const v: ButtonViewer = { kind: "signed_out" };
    expect(decideButton(v, person(), null)).toBe("sign_in");
    expect(decideButton(v, business(), rel("follow", "outgoing", "accepted"))).toBe("sign_in");
  });

  it("needs setup gives finish_setup, even on a managed page (2.3, 2.14)", () => {
    const v: ButtonViewer = { kind: "needs_setup" };
    expect(decideButton(v, person(), null)).toBe("finish_setup");
    expect(decideButton(v, business(), rel("connection", "incoming", "pending"))).toBe("finish_setup");
  });

  it("a managed page gives none, whatever the relationship (2.4, 2.15)", () => {
    expect(decideButton(as("person", ["me", "p1"]), person(), null)).toBe("none");
    expect(decideButton(as("person", ["me", "b1"]), business(), null)).toBe("none");
    expect(
      decideButton(as("business", ["me", "b1"]), business("b1"), rel("connection", "incoming", "pending")),
    ).toBe("none");
  });

  it("a business on a person page gives none (2.5, 2.16)", () => {
    expect(decideButton(as("business"), person(), null)).toBe("none");
    expect(decideButton(as("business"), person(), rel("follow", "outgoing", "accepted"))).toBe("none");
  });

  it("a person on a business page gives follow when there is no follow (2.6)", () => {
    expect(decideButton(as("person"), business(), null)).toBe("follow");
  });

  it("a person on a business page gives following for an outgoing follow (2.7)", () => {
    expect(decideButton(as("person"), business(), rel("follow", "outgoing", "accepted"))).toBe("following");
  });

  it("same type with no relationship gives connect (2.8)", () => {
    expect(decideButton(as("person"), person(), null)).toBe("connect");
    expect(decideButton(as("business"), business(), null)).toBe("connect");
  });

  it("an outgoing pending or declined connection gives request_sent (2.9)", () => {
    expect(decideButton(as("person"), person(), rel("connection", "outgoing", "pending"))).toBe("request_sent");
    expect(decideButton(as("person"), person(), rel("connection", "outgoing", "declined"))).toBe("request_sent");
  });

  it("an incoming pending connection gives respond (2.10)", () => {
    expect(decideButton(as("person"), person(), rel("connection", "incoming", "pending"))).toBe("respond");
    expect(decideButton(as("business"), business(), rel("connection", "incoming", "pending"))).toBe("respond");
  });

  it("an accepted connection in either direction gives connected (2.11)", () => {
    expect(decideButton(as("person"), person(), rel("connection", "outgoing", "accepted"))).toBe("connected");
    expect(decideButton(as("person"), person(), rel("connection", "incoming", "accepted"))).toBe("connected");
  });

  it("an incoming declined connection gives connect (2.12)", () => {
    expect(decideButton(as("person"), person(), rel("connection", "incoming", "declined"))).toBe("connect");
  });

  it("a follow row on a same type pair falls back to connect (design row 12)", () => {
    expect(decideButton(as("person"), person(), rel("follow", "outgoing", "accepted"))).toBe("connect");
  });
});
