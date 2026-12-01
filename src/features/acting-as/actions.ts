"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { ACTING_COOKIE, getManagedProfiles } from "./helper";

export type SwitchActingResult = { ok: true } | { ok: false; message: string };

const profileIdSchema = z.string().uuid();

// The cookie is only a hint; the id is checked against my_profiles() here and again on every read.
export async function switchActingProfile(profileId: string): Promise<SwitchActingResult> {
  const parsed = profileIdSchema.safeParse(profileId);
  const managed = parsed.success ? await getManagedProfiles() : [];
  if (!parsed.success || !managed.some((m) => m.profileId === parsed.data)) {
    return { ok: false, message: t("error.generic", await getInterfaceLanguage()) };
  }
  (await cookies()).set(ACTING_COOKIE, parsed.data, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  return { ok: true };
}
