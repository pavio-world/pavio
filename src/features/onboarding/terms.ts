import { site } from "@/config/site";
export type TermsDocument = "terms" | "privacy";
export const TERMS_DOCUMENTS: readonly TermsDocument[] = ["terms", "privacy"];
export type OnboardingState = "needsProfile" | "needsTerms" | "onboarded";
export function currentVersion(doc: TermsDocument): string {
  return doc === "terms" ? site.legal.termsVersion : site.legal.privacyVersion;
}
// Documents with no acceptance row for the current version.
export function missingDocuments(rows: { document_name: string; document_version: string }[]): TermsDocument[] {
  return TERMS_DOCUMENTS.filter(
    (doc) => !rows.some((r) => r.document_name === doc && r.document_version === currentVersion(doc)),
  );
}
export function deriveState(hasPerson: boolean, missing: TermsDocument[]): OnboardingState {
  if (!hasPerson) return "needsProfile";
  return missing.length ? "needsTerms" : "onboarded";
}
