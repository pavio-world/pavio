"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActingContext } from "@/features/acting-as/helper";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";
import { privateNameSchema, saveLabelSchema } from "./schema";

export type CircleActionResult = { ok: true } | { ok: false; message: string; field?: string };

type Client = Awaited<ReturnType<typeof createClient>>;
type DbErr = { code?: string; message?: string } | null;
// Writes return an error and, for update and delete, the affected rows.
type Write = { error: DbErr; data?: unknown[] | null };

// Shared steps: parse, acting profile from the session, user client, write, map errors.
// Writes are not allowed to touch is_all_followers, notifications or circle_members on relationship removal.
async function run<S extends z.ZodType>(
  scope: string,
  schema: S,
  input: unknown,
  call: (data: z.infer<S>, supabase: Client, acting: string) => PromiseLike<Write>,
  needsRow = false,
): Promise<CircleActionResult> {
  const lang = await getInterfaceLanguage();
  const generic = { ok: false as const, message: t("error.generic", lang) };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return generic;
  const ctx = await getActingContext();
  if (!ctx) return generic;
  const { error, data } = await call(parsed.data, await createClient(), ctx.acting.profileId);
  if (error) {
    logDbError(scope, error);
    const mapped = mapDbError(error);
    if (mapped.kind === "alreadyDone") {
      revalidatePath("/", "layout");
      return { ok: true };
    }
    const message = t("key" in mapped ? mapped.key : "error.generic", lang);
    return mapped.kind === "field" ? { ok: false, message, field: mapped.field } : { ok: false, message };
  }
  // Same answer for a missing circle and another owner's circle.
  if (needsRow && (data?.length ?? 0) === 0) return { ok: false, message: t("circles.notFound", lang) };
  revalidatePath("/", "layout"); // shortcut: layout-wide, narrow to /circles if it ever shows
  return { ok: true };
}

const createSchema = z.object({ name: privateNameSchema });
const renameSchema = z.object({ id: uuidSchema, name: privateNameSchema });
const labelSchema = z.object({ id: uuidSchema }).and(saveLabelSchema);
const deleteSchema = z.object({ id: uuidSchema });
const memberSchema = z.object({ circleId: uuidSchema, profileId: uuidSchema });

export async function createCircle(input: { name: string }) {
  return run("circles.create", createSchema, input, (d, s, acting) =>
    s.from("circles").insert({ owner_profile_id: acting, private_name: d.name }));
}

export async function renameCircle(input: { id: string; name: string }) {
  return run("circles.rename", renameSchema, input, (d, s, acting) =>
    s.from("circles").update({ private_name: d.name }).eq("id", d.id).eq("owner_profile_id", acting).select("id"), true);
}

export async function saveLabel(input: { id: string; show: boolean; label?: string }) {
  return run("circles.label", labelSchema, input, (d, s, acting) => {
    // Switch off keeps the stored label: only the flag is written.
    const patch = d.show ? { show_member_label: true, member_label: d.label } : { show_member_label: false };
    return s.from("circles").update(patch).eq("id", d.id).eq("owner_profile_id", acting).select("id");
  }, true);
}

export async function deleteCircle(input: { id: string }) {
  return run("circles.delete", deleteSchema, input, (d, s, acting) =>
    s.from("circles").delete().eq("id", d.id).eq("owner_profile_id", acting).select("id"), true);
}

export async function addMember(input: { circleId: string; profileId: string }) {
  return run("circles.addMember", memberSchema, input, (d, s) =>
    s.from("circle_members").insert({ circle_id: d.circleId, member_profile_id: d.profileId }));
}

export async function removeMember(input: { circleId: string; profileId: string }) {
  return run("circles.removeMember", memberSchema, input, (d, s) =>
    s.from("circle_members").delete().eq("circle_id", d.circleId).eq("member_profile_id", d.profileId).select("id"), true);
}
