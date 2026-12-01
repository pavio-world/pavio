"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LANGUAGE_COOKIE, t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

const languageSchema = z.enum(["en", "sw"]);

export type SetLanguageResult = { ok: true } | { ok: false; message: string };

export async function setLanguage(_prev: SetLanguageResult | null, formData: FormData): Promise<SetLanguageResult> {
  const parsed = languageSchema.safeParse(formData.get("lang"));
  if (!parsed.success) return { ok: false, message: t("language.invalid", await getInterfaceLanguage()) };
  const hasSession = (await cookies()).getAll().some((c) => c.name.startsWith("sb-"));
  const { getManagedProfiles } = await import("@/features/acting-as/helper");
  const person = hasSession ? (await getManagedProfiles()).find((m) => m.role === "person") : undefined;
  if (person) {
    // Signed in: the choice lives on the person profile, never on a business.
    const { createClient } = await import("@/lib/supabase/server");
    const { error } = await (await createClient())
      .from("profiles")
      .update({ preferred_language: parsed.data })
      .eq("id", person.profileId);
    if (error) return { ok: false, message: t("error.generic", await getInterfaceLanguage()) };
    return { ok: true };
  }
  (await cookies()).set(LANGUAGE_COOKIE, parsed.data, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
  return { ok: true };
}
