"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { switchActingProfile } from "@/features/acting-as/actions";
import { getActingContext } from "@/features/acting-as/helper";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { businessSchema } from "./schema";

export type BusinessFormState = {
  fieldErrors?: Partial<Record<"handle" | "displayName" | "category" | "city" | "bio", string>>;
  formError?: string;
  values?: Record<string, string>;
  needsConfirm?: boolean;
  saved?: boolean;
} | null;

const FIELDS = ["handle", "displayName", "category", "city", "bio", "dotColour"] as const;
// Zod path to the message shown on that field.
const PARSE_KEYS: Record<string, StringKey> = {
  handle: "onboarding.handleInvalid",
  displayName: "onboarding.displayNameInvalid",
  category: "business.error.categoryLength",
  city: "business.error.cityLength",
  bio: "profile.error.bioLength",
};

export async function createBusiness(_prev: BusinessFormState, formData: FormData): Promise<BusinessFormState> {
  const lang = await getInterfaceLanguage();
  const msg = (k: StringKey) => t(k, lang);
  const raw = Object.fromEntries(FIELDS.map((f) => [f, formData.get(f)]));
  const values = Object.fromEntries(FIELDS.map((f) => [f, typeof raw[f] === "string" ? raw[f] : ""]));
  const parsed = businessSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    let formError: string | undefined;
    for (const { path } of parsed.error.issues) {
      const key = PARSE_KEYS[String(path[0])];
      if (key) fieldErrors[String(path[0])] = msg(key);
      else formError = msg("error.generic");
    }
    return { fieldErrors, formError, values };
  }
  const ctx = await getActingContext();
  if (!ctx) return { formError: msg("error.generic"), values };
  const d = parsed.data;
  // shortcut: optional fields go through as null; the generated type says string because it was written by hand.
  const orNull = (v: string | null) => v as string;
  const { data, error } = await (await createClient()).rpc("create_business", {
    p_acting: ctx.acting.profileId,
    p_handle: d.handle,
    p_display_name: d.displayName,
    p_category: orNull(d.category),
    p_city: orNull(d.city),
    p_bio: orNull(d.bio),
    p_dot_colour: d.dotColour,
  });
  if (error || !data) {
    logDbError("business.create", error);
    const mapped = mapDbError(error);
    if (mapped.kind === "field") return { fieldErrors: { [mapped.field]: msg(mapped.key) }, values };
    return { formError: msg("key" in mapped ? mapped.key : "error.generic"), values };
  }
  // The business exists even if the switch fails, so go to its page either way.
  await switchActingProfile(data);
  redirect(`/${d.handle}`);
}

export async function updateBusiness(_prev: BusinessFormState, formData: FormData): Promise<BusinessFormState> {
  const lang = await getInterfaceLanguage();
  const msg = (k: StringKey) => t(k, lang);
  const raw = Object.fromEntries(FIELDS.map((f) => [f, formData.get(f)]));
  const values = Object.fromEntries(FIELDS.map((f) => [f, typeof raw[f] === "string" ? raw[f] : ""]));
  const parsed = businessSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    let formError: string | undefined;
    for (const { path } of parsed.error.issues) {
      const key = PARSE_KEYS[String(path[0])];
      if (key) fieldErrors[String(path[0])] = msg(key);
      else formError = msg("error.generic");
    }
    return { fieldErrors, formError, values };
  }
  const ctx = await getActingContext();
  if (!ctx || ctx.acting.type !== "business") return { formError: msg("error.generic"), values };
  const d = parsed.data;
  // The stored handle comes from my_profiles(), never from the form.
  if (d.handle !== ctx.acting.handle && formData.get("confirmHandleChange") !== "yes") {
    return { needsConfirm: true, values };
  }
  const supabase = await createClient();
  const acting = ctx.acting.profileId;
  const fail = (error: Parameters<typeof mapDbError>[0]): BusinessFormState => {
    const mapped = mapDbError(error);
    if (mapped.kind === "field") return { fieldErrors: { [mapped.field]: msg(mapped.key) }, values };
    return { formError: msg("key" in mapped ? mapped.key : "error.generic"), values };
  };
  const { data: rows, error } = await supabase
    .from("profiles")
    .update({ handle: d.handle, display_name: d.displayName, bio: d.bio, city: d.city, dot_colour: d.dotColour })
    .eq("id", acting)
    .select("id");
  if (error) {
    logDbError("business.update", error);
    return fail(error);
  }
  if (!rows?.length) return { formError: msg("error.generic"), values };
  // shortcut: two writes, not one transaction; a failure here leaves the profile saved and the user can submit again.
  const { error: detailsError } = await supabase
    .from("business_details")
    .upsert({ profile_id: acting, category: d.category }, { onConflict: "profile_id" });
  if (detailsError) {
    logDbError("business.update.details", detailsError);
    return fail(detailsError);
  }
  revalidatePath("/business/edit");
  return { saved: true, values };
}
