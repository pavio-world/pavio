"use server";
import { redirect } from "next/navigation";
import { isSafeReturnPath } from "@/features/auth/schema";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { getOnboardingInfo } from "./queries";
import { onboardingSchema } from "./schema";
import { currentVersion, TERMS_DOCUMENTS, type TermsDocument } from "./terms";
export type OnboardingResult = { fieldErrors?: Partial<Record<"handle" | "displayName" | "terms", string>>; formError?: string } | null;
const dest = (next: unknown) => (isSafeReturnPath(next) ? next : "/home");
// Records acceptance rows; ignoreDuplicates makes a retry a no-op (Req 6.19).
async function recordAcceptances(userId: string, docs: readonly TermsDocument[]) {
  const supabase = await createClient();
  const { error } = await supabase.from("terms_acceptances").upsert(
    docs.map((d) => ({ user_id: userId, document_name: d, document_version: currentVersion(d) })),
    { onConflict: "user_id,document_name,document_version", ignoreDuplicates: true },
  );
  return error;
}
export async function createProfile(_prev: OnboardingResult, formData: FormData): Promise<OnboardingResult> {
  const lang = await getInterfaceLanguage();
  const msg = (k: StringKey) => t(k, lang);
  const parsed = onboardingSchema.safeParse({
    handle: formData.get("handle"),
    displayName: formData.get("displayName"),
    language: formData.get("language"),
    dotColour: formData.get("dotColour"),
    terms: formData.get("terms") === "on",
  });
  if (!parsed.success) {
    const paths = new Set(parsed.error.issues.map((i) => i.path[0]));
    return {
      fieldErrors: {
        ...(paths.has("handle") && { handle: msg("onboarding.handleInvalid") }),
        ...(paths.has("displayName") && { displayName: msg("onboarding.displayNameInvalid") }),
        ...(paths.has("terms") && { terms: msg("onboarding.termsRequired") }),
      },
      ...(["language", "dotColour"].some((p) => paths.has(p)) && { formError: msg("error.generic") }),
    };
  }
  const { userId } = await getOnboardingInfo();
  if (!userId) redirect("/sign-in");
  if (await recordAcceptances(userId, TERMS_DOCUMENTS)) return { formError: msg("error.generic") };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").insert({
    type: "person",
    handle: parsed.data.handle,
    display_name: parsed.data.displayName,
    preferred_language: parsed.data.language,
    dot_colour: parsed.data.dotColour,
  });
  if (error) {
    const mapped = mapDbError(error);
    if (mapped.kind === "redirectHome") redirect("/home");
    if (mapped.kind === "field") return { fieldErrors: { [mapped.field]: msg(mapped.key) } };
    return { formError: msg(mapped.kind === "alreadyDone" ? "error.generic" : mapped.key) };
  }
  redirect(dest(formData.get("next")));
}
export async function acceptTermsOnly(_prev: OnboardingResult, formData: FormData): Promise<OnboardingResult> {
  const lang = await getInterfaceLanguage();
  if (formData.get("terms") !== "on") return { fieldErrors: { terms: t("onboarding.termsRequired", lang) } };
  const { userId, missing } = await getOnboardingInfo();
  if (!userId) redirect("/sign-in");
  if (missing.length && (await recordAcceptances(userId, missing))) return { formError: t("error.generic", lang) };
  redirect(dest(formData.get("next")));
}
