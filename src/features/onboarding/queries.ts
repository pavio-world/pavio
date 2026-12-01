import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { currentVersion, deriveState, missingDocuments, TERMS_DOCUMENTS, type OnboardingState, type TermsDocument } from "./terms";
export type OnboardingInfo = { state: OnboardingState; missing: TermsDocument[]; userId: string | null };
// Reads my_profiles() and the user's own acceptance rows (RLS limits them to the login).
export async function getOnboardingInfo(client?: SupabaseClient<Database>): Promise<OnboardingInfo> {
  const supabase = client ?? (await createClient());
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub ?? null;
  if (!userId) return { state: "needsProfile", missing: [...TERMS_DOCUMENTS], userId };
  const [profiles, terms] = await Promise.all([
    supabase.rpc("my_profiles"),
    supabase
      .from("terms_acceptances")
      .select("document_name, document_version")
      .in("document_name", [...TERMS_DOCUMENTS])
      .in("document_version", [currentVersion("terms"), currentVersion("privacy")]),
  ]);
  if (profiles.error || terms.error) throw new Error("onboarding state lookup failed");
  const hasPerson = (profiles.data ?? []).some((p) => p.role === "person" && p.type === "person");
  const missing = missingDocuments(terms.data ?? []);
  return { state: deriveState(hasPerson, missing), missing, userId };
}
export async function getOnboardingState(client?: SupabaseClient<Database>): Promise<OnboardingState> {
  return (await getOnboardingInfo(client)).state;
}
