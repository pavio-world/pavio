import { describe, expect, it } from "vitest";
import {
  TOP8_MAX,
  feature,
  moveDown,
  moveUp,
  swap,
  unfeature,
  validateList,
  type Top8Result,
} from "./top8-logic";

const mk = (n: number) => Array.from({ length: n }, (_, i) => `v${i}`);
const lengths = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ids = (r: Top8Result) => {
  if (!r.ok) throw new Error(`refused: ${r.refusal}`);
  return r.ids;
};

// Property 4 (logic half): no operation ever returns more than 8 ids or a duplicate.
const sane = (r: Top8Result) =>
  !r.ok || (r.ids.length <= TOP8_MAX && new Set(r.ids).size === r.ids.length);

describe("top8-logic", () => {
  it.each(lengths)("feature appends or refuses at length %i", (n) => {
    const list = mk(n);
    const r = feature(list, "new");
    if (n < TOP8_MAX) expect(ids(r)).toEqual([...list, "new"]);
    else expect(r).toEqual({ ok: false, refusal: "full" });
    expect(sane(r)).toBe(true);
  });

  it("refuses a duplicate on feature, even when full", () => {
    expect(feature(mk(3), "v1")).toEqual({ ok: false, refusal: "duplicate" });
    expect(feature(mk(8), "v1")).toEqual({ ok: false, refusal: "duplicate" });
  });

  it.each(lengths)("unfeature removes an id at length %i and is a no op when absent", (n) => {
    const list = mk(n);
    expect(ids(unfeature(list, "absent"))).toEqual(list);
    if (n > 0) expect(ids(unfeature(list, "v0"))).toEqual(list.slice(1));
  });

  it.each(lengths.filter((n) => n > 0))("moveUp and moveDown at length %i", (n) => {
    const list = mk(n);
    const last = `v${n - 1}`;
    expect(ids(moveUp(list, "v0"))).toEqual(list); // first position
    expect(ids(moveDown(list, last))).toEqual(list); // last position
    if (n > 1) {
      expect(ids(moveUp(list, last))).toEqual([...list.slice(0, n - 2), last, `v${n - 2}`]);
      expect(ids(moveDown(list, "v0"))).toEqual(["v1", "v0", ...list.slice(2)]);
    }
  });

  it("moves in the middle", () => {
    expect(ids(moveUp(mk(4), "v2"))).toEqual(["v0", "v2", "v1", "v3"]);
    expect(ids(moveDown(mk(4), "v1"))).toEqual(["v0", "v2", "v1", "v3"]);
  });

  it("refuses move of an absent id", () => {
    expect(moveUp(mk(3), "x")).toEqual({ ok: false, refusal: "not_featured" });
    expect(moveDown([], "x")).toEqual({ ok: false, refusal: "not_featured" });
  });

  it("swap: incoming takes the outgoing index", () => {
    expect(ids(swap(mk(8), "v3", "new"))).toEqual(["v0", "v1", "v2", "new", "v4", "v5", "v6", "v7"]);
    expect(ids(swap(["a"], "a", "b"))).toEqual(["b"]);
  });

  it("swap refuses an absent outgoing id, a present incoming id and in equal to out", () => {
    expect(swap(mk(3), "x", "new")).toEqual({ ok: false, refusal: "not_featured" });
    expect(swap(mk(3), "v0", "v2")).toEqual({ ok: false, refusal: "duplicate" });
    expect(swap(mk(3), "v1", "v1")).toEqual({ ok: false, refusal: "duplicate" });
  });

  it.each([
    [mk(0), true],
    [mk(8), true],
    [mk(9), false],
    [["a", "b", "a"], false],
  ])("validateList %j -> %s", (list, valid) => {
    expect(validateList(list).ok).toBe(valid);
  });

  it("validateList refusal kinds", () => {
    expect(validateList(mk(9))).toEqual({ ok: false, refusal: "full" });
    expect(validateList(["a", "a"])).toEqual({ ok: false, refusal: "duplicate" });
  });

  it("never mutates its input and returns a new array", () => {
    const list = Object.freeze(mk(5)) as string[];
    const copy = [...list];
    const results = [
      feature(list, "new"),
      unfeature(list, "v2"),
      moveUp(list, "v3"),
      moveDown(list, "v1"),
      swap(list, "v1", "new"),
      validateList(list),
    ];
    expect(list).toEqual(copy);
    for (const r of results) {
      expect(sane(r)).toBe(true);
      if (r.ok) expect(r.ids).not.toBe(list);
    }
  });
});
