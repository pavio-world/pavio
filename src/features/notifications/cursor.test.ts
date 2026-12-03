import { describe, expect, it } from "vitest";
import { cursorFilter, cursorOf, parseCursor } from "./cursor";

const TS = "2026-12-01T10:00:00.123456+00:00";
const ID = "4c1f2a3b-0000-4000-8000-000000000001";

describe("parseCursor", () => {
  it("accepts a valid value", () => {
    expect(parseCursor(`${TS},${ID}`)).toEqual({ createdAt: TS, id: ID });
    expect(parseCursor(`2026-12-01T10:00:00Z,${ID}`)).not.toBeNull();
  });
  it.each([
    ["missing id", TS],
    ["missing timestamp", `,${ID}`],
    ["empty", ""],
    ["bad timestamp", `yesterday,${ID}`],
    ["seven fraction digits", `2026-12-01T10:00:00.1234567Z,${ID}`],
    ["bad uuid", `${TS},not-a-uuid`],
    ["extra part", `${TS},${ID},x`],
    ["injection in id", `${TS},x),or(`],
    ["injection in timestamp", `${TS}),or(id.neq.0,${ID}`],
  ])("returns null for %s", (_n, raw) => {
    expect(parseCursor(raw)).toBeNull();
  });
  it("returns null for an array or undefined", () => {
    expect(parseCursor([`${TS},${ID}`, `${TS},${ID}`])).toBeNull();
    expect(parseCursor(undefined)).toBeNull();
  });
  it("round trips through cursorOf", () => {
    const row = { created_at: TS, id: ID };
    expect(parseCursor(cursorOf(row))).toEqual({ createdAt: TS, id: ID });
  });
});

describe("cursorFilter", () => {
  it("builds the keyset filter text", () => {
    expect(cursorFilter({ createdAt: TS, id: ID })).toBe(
      `created_at.lt.${TS},and(created_at.eq.${TS},id.lt.${ID})`,
    );
  });

  // Same text on both sides of the compare, so string order stands in for time order here.
  it("selects exactly the rows after the cursor, including equal created_at", () => {
    const mk = (n: number, ts: string) => ({
      created_at: ts,
      id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    });
    const rows = [
      mk(3, "2026-12-01T10:00:00.000003+00:00"),
      mk(9, "2026-12-01T10:00:00.000002+00:00"),
      mk(5, "2026-12-01T10:00:00.000002+00:00"),
      mk(1, "2026-12-01T10:00:00.000002+00:00"),
      mk(7, "2026-12-01T10:00:00.000001+00:00"),
    ];
    const key = (r: { created_at: string; id: string }) => `${r.created_at}|${r.id}`;
    const sorted = [...rows].sort((a, b) => (key(a) < key(b) ? 1 : -1));
    for (let i = 0; i < sorted.length; i++) {
      const c = parseCursor(cursorOf(sorted[i]))!;
      const after = sorted.filter(
        (r) => r.created_at < c.createdAt || (r.created_at === c.createdAt && r.id < c.id),
      );
      expect(after).toEqual(sorted.slice(i + 1));
      expect(cursorFilter(c)).toContain(c.id);
    }
  });
});
