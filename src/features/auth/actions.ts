"use server";

import { redirect } from "next/navigation";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { emailSchema, isSafeReturnPath } from "./schema";

export type MagicLinkResult = { ok: boolean; message: string } | null;

function callbackUrl(next: unknown) {
  const url = new URL("/auth/callback", process.env.NEXT_PUBLIC_SITE_URL);
  if (isSafeReturnPath(next)) url.searchParams.set("next", next);
  return url.toString();
}

// The same "check your email" answer for success, Auth errors and rate limits,
// so the response never reveals whether an address is known.
export async function sendMagicLink(_prev: MagicLinkResult, formData: FormData): Promise<MagicLinkResult> {
  const lang = await getInterfaceLanguage();
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { ok: false, message: t("auth.emailInvalid", lang) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: callbackUrl(formData.get("next")) },
  });
  if (error) console.error("sendMagicLink failed", error.status, error.code);
  return { ok: true, message: t("auth.checkEmail", lang) };
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  // The flag is checked here too, so the action is dead while the provider is off.
  if (process.env.AUTH_GOOGLE_ENABLED !== "true") redirect("/sign-in");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(formData.get("next")) },
  });
  if (error || !data.url) {
    console.error("signInWithGoogle failed", error?.status, error?.code);
    redirect("/sign-in");
  }
  redirect(data.url);
}
