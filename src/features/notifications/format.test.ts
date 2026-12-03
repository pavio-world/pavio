import { describe, expect, it } from "vitest";
import { badgeOf, fillVars, formatWeekDate, formatWhen } from "./format";

describe("formatWhen (Nairobi time)", () => {
  it("20:59 UTC stays on the same Nairobi day at 23:59", () => {
    expect(formatWhen("2026-12-01T20:59:00Z", "en")).toMatch(/1 Dec 2026.*23:59/);
    expect(formatWhen("2026-12-01T20:59:00Z", "sw")).toMatch(/1.*2026.*23:59/);
  });
  it("21:00 UTC is 00:00 of the next Nairobi day", () => {
    expect(formatWhen("2026-12-01T21:00:00Z", "en")).toMatch(/2 Dec 2026.*00:00/);
    expect(formatWhen("2026-12-01T21:00:00Z", "sw")).toMatch(/2.*2026.*00:00/);
  });
});

describe("formatWeekDate", () => {
  it("does not shift a calendar date", () => {
    expect(formatWeekDate("2026-11-30", "en")).toBe("30 Nov 2026");
    expect(formatWeekDate("2026-12-01", "en")).toBe("1 Dec 2026");
    expect(formatWeekDate("2026-12-01", "sw")).toMatch(/^1 .*2026$/);
  });
});

describe("badgeOf", () => {
  it("maps counts to the badge", () => {
    expect(badgeOf(0)).toBeNull();
    expect(badgeOf(null)).toBeNull();
    expect(badgeOf(1)).toBe("1");
    expect(badgeOf(9)).toBe("9");
    expect(badgeOf(10)).toBe("9+");
  });
});

// Inline fixtures: the real keys arrive in task 2.4 (design section 9).
const en = {
  weeklyOne: "You appeared in search once",
  weeklyOther: "You appeared in search {n} times",
  unreadOne: "1 unread notification",
  unreadOther: "{n} unread notifications",
  unreadMany: "More than 9 unread notifications",
  weekRange: "{start} to {end}",
};
const sw = {
  weeklyOne: "Ulionekana kwenye utafutaji mara moja",
  weeklyOther: "Ulionekana kwenye utafutaji mara {n}",
  unreadOne: "Arifa moja haijasomwa",
  unreadOther: "Arifa {n} hazijasomwa",
  unreadMany: "Zaidi ya arifa 9 hazijasomwa",
  weekRange: "{start} hadi {end}",
};

function label(s: typeof en, n: number): string | null {
  if (n === 0) return null;
  if (n === 1) return s.unreadOne;
  return n > 9 ? s.unreadMany : fillVars(s.unreadOther, { n });
}
const weekly = (s: typeof en, n: number) => fillVars(n === 1 ? s.weeklyOne : s.weeklyOther, { n });

describe("labels and weekly sentence", () => {
  it("English for 0, 1, 2 and 25", () => {
    expect(label(en, 0)).toBeNull();
    expect(label(en, 1)).toBe("1 unread notification");
    expect(label(en, 2)).toBe("2 unread notifications");
    expect(label(en, 25)).toBe("More than 9 unread notifications");
    expect(weekly(en, 1)).toBe("You appeared in search once");
    expect(weekly(en, 2)).toBe("You appeared in search 2 times");
    expect(weekly(en, 25)).toBe("You appeared in search 25 times");
  });
  it("Swahili for 0, 1, 2 and 25", () => {
    expect(label(sw, 0)).toBeNull();
    expect(label(sw, 1)).toBe("Arifa moja haijasomwa");
    expect(label(sw, 2)).toBe("Arifa 2 hazijasomwa");
    expect(label(sw, 25)).toBe("Zaidi ya arifa 9 hazijasomwa");
    expect(weekly(sw, 1)).toContain("mara moja");
    expect(weekly(sw, 5)).toContain("mara 5");
    expect(weekly(sw, 25)).toContain("mara 25");
  });
  it("fills the week range and leaves unknown variables alone", () => {
    expect(fillVars(en.weekRange, { start: "a", end: "b" })).toBe("a to b");
    expect(fillVars("{n} {start}", {})).toBe("{n} {start}");
  });
});
