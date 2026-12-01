"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActingContext } from "@/features/acting-as/helper";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";

export type ActionResult = { ok: true } | { ok: false; message: string };

const sendSchema = z.object({ targetId: uuidSchema, kind: z.enum(["connection", "follow"]) });
const respondSchema = z.object({ relationshipId: uuidSchema, accept: z.boolean() });
const removeSchema = z.object({ relationshipId: uuidSchema });

type Rpc = (supabase: Awaited<ReturnType<typeof createClient>>, actingId: string) => PromiseLike<{ error: { code?: string; message?: string } | null }>;

// Shared steps: parse, acting profile from the session, user client, RPC, map errors.
async function run<S extends z.ZodType>(scope: string, schema: S, input: unknown, call: (data: z.infer<S>) => Rpc): Promise<ActionResult> {
  const lang = await getInterfaceLanguage();
  const generic: ActionResult = { ok: false, message: t("error.generic", lang) };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return generic;
  const ctx = await getActingContext();
  if (!ctx) return generic;
  const { error } = await call(parsed.data)(await createClient(), ctx.acting.profileId);
  if (error) {
    logDbError(scope, error);
    const mapped = mapDbError(error);
    return { ok: false, message: t("key" in mapped ? mapped.key : "error.generic", lang) };
  }
  revalidatePath("/", "layout"); // shortcut: layout-wide, narrow to the two paths if it ever shows
  return { ok: true };
}

export async function sendRequest(input: { targetId: string; kind: "connection" | "follow" }) {
  return run("relationships.send", sendSchema, input, (d) => (s, acting) =>
    s.rpc("request_relationship", { p_from: acting, p_to: d.targetId, p_type: d.kind }));
}

export async function respond(input: { relationshipId: string; accept: boolean }) {
  return run("relationships.respond", respondSchema, input, (d) => (s) =>
    s.rpc("respond_to_connection", { p_relationship_id: d.relationshipId, p_accept: d.accept }));
}

export async function removeRelationship(input: { relationshipId: string }) {
  return run("relationships.remove", removeSchema, input, (d) => (s) =>
    s.rpc("remove_relationship", { p_relationship_id: d.relationshipId }));
}
