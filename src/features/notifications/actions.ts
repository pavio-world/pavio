"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import type { ActionResult } from "@/features/relationships/actions";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";
import { KNOWN_TYPES } from "./constants";

// Closed set of internal targets the row buttons can send. Anything else is refused.
const TO_SHAPE = /^\/(connections|search|vouches\?tab=received|[a-z][a-z0-9_]{2,29})$/;

export async function markAllRead(): Promise<ActionResult> {
  const lang = await getInterfaceLanguage();
  const generic: ActionResult = { ok: false, message: t("notifications.markError", lang) };
  const ctx = await getActingContext();
  if (!ctx) return generic;
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_profile_id", ctx.acting.profileId)
    .in("type", [...KNOWN_TYPES])
    .is("read_at", null);
  if (error) {
    logDbError("notifications.markAll", error);
    return generic;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function openNotification(formData: FormData): Promise<void> {
  const id = uuidSchema.safeParse(formData.get("id"));
  const to = formData.get("to");
  if (!id.success || typeof to !== "string" || !TO_SHAPE.test(to)) redirect("/notifications");
  const ctx = await getActingContext();
  if (ctx) {
    // Zero rows updated (other profile's id, unknown id, already read) is not an error and looks the same.
    const supabase = await createClient();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id.data!)
      .eq("recipient_profile_id", ctx.acting.profileId)
      .is("read_at", null);
    if (error) logDbError("notifications.open", error); // still redirect: the user is leaving
  }
  revalidatePath("/", "layout");
  redirect(to as string);
}
