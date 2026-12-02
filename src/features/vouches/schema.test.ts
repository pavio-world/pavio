import { describe, expect, it } from "vitest";
import {
  BODY_MAX,
  bodySchema,
  countPoints,
  createVouchSchema,
  normaliseBody,
  readVouchForm,
  top8ListSchema,
  top8OpSchema,
  updateVouchSchema,
  vouchInputSchema,
} from "./schema";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";

describe("body", () => {
  it.each([
    [0, false],
    [1, true],
    [BODY_MAX, true],
    [BODY_MAX + 1, false],
  ])("length %i ok=%s", (n, ok) => {
    expect(bodySchema.safeParse("a".repeat(n)).success).toBe(ok);
  });

  it("counts an emoji as one code point", () => {
    expect(countPoints("😀")).toBe(1);
    expect(bodySchema.safeParse("😀".repeat(BODY_MAX)).success).toBe(true);
    expect(bodySchema.safeParse("😀".repeat(BODY_MAX + 1)).success).toBe(false);
  });

  it("rejects whitespace only", () => {
    expect(bodySchema.safeParse(" \n\t \r\n ").success).toBe(false);
  });

  it("strips control characters and normalises line breaks", () => {
    expect(normaliseBody("a\u0000b\u0007c\td\re")).toBe("abcde");
    expect(normaliseBody("one\r\ntwo\nthree")).toBe("one\ntwo\nthree");
    expect(bodySchema.parse("  hi\r\nthere  ")).toBe("hi\nthere");
  });
});

describe("vouchInputSchema", () => {
  it("accepts public and connections", () => {
    expect(vouchInputSchema.safeParse({ audience: "public", body: "ok" }).success).toBe(true);
    expect(vouchInputSchema.safeParse({ audience: "connections", body: "ok" }).success).toBe(true);
  });

  it("ignores circle ids for public", () => {
    const r = vouchInputSchema.parse({ audience: "public", body: "ok", circleIds: [A] });
    expect(r).toEqual({ audience: "public", body: "ok" });
  });

  it("accepts circles with ids", () => {
    const r = vouchInputSchema.safeParse({ audience: "circles", body: "ok", circleIds: [A, B] });
    expect(r.success).toBe(true);
  });

  it.each([
    ["no ids", undefined],
    ["empty ids", []],
    ["non uuid id", ["nope"]],
    ["duplicate ids", [A, A]],
  ])("rejects circles with %s", (_n, circleIds) => {
    expect(vouchInputSchema.safeParse({ audience: "circles", body: "ok", circleIds }).success).toBe(false);
  });

  it("rejects an unknown audience", () => {
    expect(vouchInputSchema.safeParse({ audience: "group", body: "ok" }).success).toBe(false);
  });
});

describe("create and update", () => {
  it("require a uuid", () => {
    expect(createVouchSchema.safeParse({ subjectId: A, audience: "public", body: "ok" }).success).toBe(true);
    expect(createVouchSchema.safeParse({ subjectId: "x", audience: "public", body: "ok" }).success).toBe(false);
    expect(updateVouchSchema.safeParse({ vouchId: A, audience: "connections", body: "ok" }).success).toBe(true);
    expect(updateVouchSchema.safeParse({ audience: "public", body: "ok" }).success).toBe(false);
  });
});

describe("top8", () => {
  it.each([
    [[], true],
    [[A, B, C, "44444444-4444-4444-8444-444444444444", "55555555-5555-4555-8555-555555555555",
      "66666666-6666-4666-8666-666666666666", "77777777-7777-4777-8777-777777777777",
      "88888888-8888-4888-8888-888888888888"], true],
    [[A, A], false],
    [["x"], false],
  ])("list %j ok=%s", (list, ok) => {
    expect(top8ListSchema.safeParse(list).success).toBe(ok);
  });

  it("rejects nine ids", () => {
    const nine = Array.from({ length: 9 }, (_, i) => `00000000-0000-4000-8000-00000000000${i}`);
    expect(top8ListSchema.safeParse(nine).success).toBe(false);
  });

  it("op shapes", () => {
    expect(top8OpSchema.safeParse({ op: "feature", vouchId: A }).success).toBe(true);
    expect(top8OpSchema.safeParse({ op: "down", vouchId: A }).success).toBe(true);
    expect(top8OpSchema.safeParse({ op: "swap", outId: A, inId: B }).success).toBe(true);
    expect(top8OpSchema.safeParse({ op: "swap", vouchId: A }).success).toBe(false);
    expect(top8OpSchema.safeParse({ op: "feature", outId: A, inId: B }).success).toBe(false);
    expect(top8OpSchema.safeParse({ op: "bogus", vouchId: A }).success).toBe(false);
  });
});

describe("readVouchForm", () => {
  it("reads audience, body and every circle id", () => {
    const fd = new FormData();
    fd.set("audience", "circles");
    fd.set("body", "hello");
    fd.append("circleIds", A);
    fd.append("circleIds", B);
    expect(readVouchForm(fd)).toEqual({ audience: "circles", body: "hello", circleIds: [A, B] });
    expect(vouchInputSchema.safeParse(readVouchForm(fd)).success).toBe(true);
  });

  it("yields a failing parse for an empty form", () => {
    expect(vouchInputSchema.safeParse(readVouchForm(new FormData())).success).toBe(false);
  });
});
