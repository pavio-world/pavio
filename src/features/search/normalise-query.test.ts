import { describe, expect, it } from "vitest";
import { hasMinLength, MIN_LENGTH, normaliseQuery } from "./normalise-query";

describe("normaliseQuery", () => {
  it("collapses runs of spaces, tabs and line breaks", () => {
    expect(normaliseQuery("a   b")).toBe("a b");
    expect(normaliseQuery("a\tb")).toBe("a b");
    expect(normaliseQuery("a\r\n\nb")).toBe("a b");
  });

  it("deletes control characters", () => {
    expect(normaliseQuery("ab\u0000c\u0007d\u007f")).toBe("abcd");
  });

  it("trims leading and trailing space", () => {
    expect(normaliseQuery("  plumber \t")).toBe("plumber");
    expect(normaliseQuery("   ")).toBe("");
  });

  it("keeps case and non ASCII letters", () => {
    expect(normaliseQuery("Mwalimu Wa Hesabu")).toBe("Mwalimu Wa Hesabu");
    expect(normaliseQuery("  café Ñandú Ωmega ")).toBe("café Ñandú Ωmega");
  });

  it("treats an emoji as one character in the cut", () => {
    const s = "😀".repeat(101);
    const out = normaliseQuery(s);
    expect(Array.from(out)).toHaveLength(100);
    expect(out).toBe("😀".repeat(100));
  });

  it("cuts to 100 code points and trims the end after the cut", () => {
    expect(normaliseQuery("a".repeat(150))).toBe("a".repeat(100));
    expect(normaliseQuery("a".repeat(99) + " bbb")).toBe("a".repeat(99));
  });
});

describe("hasMinLength", () => {
  it("MIN_LENGTH is 2", () => expect(MIN_LENGTH).toBe(2));

  it("matches the SQL rule length(replace(q, ' ', '')) >= 2", () => {
    const cases: [string, boolean][] = [
      ["", false],
      ["a", false],
      [" a ", false],
      ["a  ", false],
      ["ab", true],
      ["a b", true],
      ["😀", false],
      ["😀😀", true],
      ["é", false],
    ];
    for (const [q, expected] of cases) expect(hasMinLength(q), JSON.stringify(q)).toBe(expected);
  });
});
