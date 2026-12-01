"use server";
import { revalidatePath } from "next/cache";
import { getActingContext } from "@/features/acting-as/helper";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { personSchema } from "./schema";

export type PersonFormState = {
  fieldErrors?: Partial<Record<"displayName" | "bio" | "tags", string>>;
  formError?: string;
  values?: Record<string, string>;
  saved?: { handle: string };
} | null;

const FIELDS = ["displayName", "bio", "tags"] as const;
const PARSE_KEYS: Record<string, StringKey> = {
  displayName: "onboarding.displayNameInvalid",
  bio: "profile.error.bioLength",
  tags: "edit.error.tags",
};

export async function updatePerson(_prev: PersonFormState, formData: FormData): Promise<PersonFormState> {
  const lang = await getInterfaceLanguage();
  const msg = (k: StringKey) => t(k, lang);
  const raw = Object.fromEntries(FIELDS.map((f) => [f, formData.get(f)]));
  const values = Object.fromEntries(FIELDS.map((f) => [f, typeof raw[f] === "string" ? raw[f] : ""]));
  const parsed = personSchema.safeParse(raw);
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
  // The acting id comes from the session context, never from the form.
  const ctx = await getActingContext();
  if (!ctx || ctx.acting.type !== "person") return { formError: msg("error.generic"), values };
  const d = parsed.data;
  const { data: rows, error } = await (await createClient())
    .from("profiles")
    .update({ display_name: d.displayName, bio: d.bio, what_i_do: d.tags })
    .eq("id", ctx.acting.profileId)
    .select("id");
  if (error) {
    logDbError("person.update", error);
    const mapped = mapDbError(error);
    if (mapped.kind === "field") return { fieldErrors: { [mapped.field]: msg(mapped.key) }, values };
    return { formError: msg("key" in mapped ? mapped.key : "error.generic"), values };
  }
  if (!rows?.length) return { formError: msg("error.generic"), values };
  revalidatePath("/edit");
  return {
    saved: { handle: ctx.acting.handle },
    values: { displayName: d.displayName, bio: d.bio ?? "", tags: d.tags.join(", ") },
  };
}
