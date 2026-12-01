import { describe, expect, it } from "vitest";
import { site } from "@/config/site";
import { deriveState, missingDocuments } from "./terms";
const t = { document_name: "terms", document_version: site.legal.termsVersion };
const p = { document_name: "privacy", document_version: site.legal.privacyVersion };
describe("onboarding state", () => {
  it("needs a profile when there is no person profile", () => {
    expect(deriveState(false, [])).toBe("needsProfile");
  });
  it("needs terms when one current row is missing", () => {
    expect(missingDocuments([t])).toEqual(["privacy"]);
    expect(deriveState(true, ["privacy"])).toBe("needsTerms");
  });
  it("treats an old version as missing", () => {
    expect(missingDocuments([{ ...t, document_version: "1999-01-01" }, p])).toEqual(["terms"]);
  });
  it("is onboarded with both current rows", () => {
    expect(deriveState(true, missingDocuments([t, p]))).toBe("onboarded");
  });
});
