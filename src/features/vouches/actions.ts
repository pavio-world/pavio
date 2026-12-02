"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { getFeaturedIds, getVouchAudience, getVouchForEdit } from "./queries";
import {
  createVouchSchema,
  deleteSchema,
  hideSchema,
  readVouchForm,
  top8ListSchema,
  top8OpSchema,
  updateVouchSchema,
} from "./schema";
import { feature, moveDown, moveUp, swap, unfeature } from "./top8-logic";

export type VouchActionResult =
  | { ok: true }
  | { ok: false; message: string; kind?: "exists" | "gone" | "top8_full" };

type DbErr = { code?: string; message?: string } | null;

const refresh = () => {
  revalidatePath("/vouches");
  revalidatePath("/", "layout"); // the profile pages show the vouch
};

// Maps a database error to a result. Logs scope and code only.
async function fail(scope: string, error: NonNullable<DbErr>): Promise<VouchActionResult> {
  logDbError(scope, error);
  const lang = await getInterfaceLanguage();
  const mapped = mapDbError(error, "vouch");
  const message = t("key" in mapped ? mapped.key : "error.generic", lang);
  if (error.code === "23505" && error.message?.includes("vouches_author_subject_key")) {
    return { ok: false, message, kind: "exists" };
  }
  if ("key" in mapped && mapped.key === "vouch.error.gone") return { ok: false, message, kind: "gone" };
  return { ok: false, message };
}

const generic = async (): Promise<VouchActionResult> => ({
  ok: false,
  message: t("error.generic", await getInterfaceLanguage()),
});

const gone = async (): Promise<VouchActionResult> => ({
  ok: false,
  message: t("vouch.error.gone", await getInterfaceLanguage()),
  kind: "gone",
});

// A profile page address, or the vouches screen when the handle cannot be read.
async function profilePath(profileId: string, flag: "sent" | "saved"): Promise<string> {
  const handle = (await getCardProfiles([profileId])).get(profileId)?.handle;
  return handle ? `/${encodeURIComponent(handle)}?vouch=${flag}` : "/vouches";
}

export async function createVouch(fd: FormData): Promise<VouchActionResult> {
  const parsed = createVouchSchema.safeParse({ subjectId: fd.get("subjectId"), ...(readVouchForm(fd) as object) });
  if (!parsed.success) return generic();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const d = parsed.data;
  const { error } = await (await createClient()).rpc("create_vouch", {
    p_author: ctx.acting.profileId,
    p_subject: d.subjectId,
    p_body: d.body,
    p_audience: d.audience,
    ...(d.audience === "circles" ? { p_circle_ids: d.circleIds } : {}),
  });
  if (error) return fail("vouches.create", error);
  refresh();
  redirect(await profilePath(d.subjectId, "sent"));
}

export async function updateVouch(fd: FormData): Promise<VouchActionResult> {
  const parsed = updateVouchSchema.safeParse({ vouchId: fd.get("vouchId"), ...(readVouchForm(fd) as object) });
  if (!parsed.success) return generic();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;
  const d = parsed.data;

  let current, audience;
  try {
    current = await getVouchForEdit(d.vouchId, acting);
    audience = current ? await getVouchAudience(d.vouchId) : null;
  } catch (e) {
    logDbError("vouches.update.load", e as DbErr);
    return generic();
  }
  if (!current || !audience) return gone();

  const supabase = await createClient();
  let failure: VouchActionResult | null = null;

  if (d.body !== current.body) {
    const { error, data } = await supabase
      .from("vouches")
      .update({ body: d.body })
      .eq("id", d.vouchId)
      .eq("author_profile_id", acting)
      .select("id");
    if (error) failure = await fail("vouches.update.body", error);
    else if ((data?.length ?? 0) === 0) failure = await gone();
  }

  if (!failure) {
    const next = d.audience === "circles" ? new Set(d.circleIds) : new Set<string>();
    const prev = new Set(audience.audience === "circles" ? audience.circleIds : []);
    const same = next.size === prev.size && [...next].every((id) => prev.has(id));
    if (d.audience !== audience.audience || !same) {
      const { error } = await supabase.rpc("set_item_audience", {
        p_item_id: d.vouchId,
        p_audience: d.audience,
        ...(d.audience === "circles" ? { p_circle_ids: d.circleIds } : {}),
      });
      if (error) failure = await fail("vouches.update.audience", error);
    }
  }

  refresh(); // on failure too: the edit route must re-read what is stored
  if (failure) return failure;
  redirect(await profilePath(current.subjectId, "saved"));
}

export async function deleteVouch(input: { vouchId: string }): Promise<VouchActionResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return generic();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const { error, data } = await (await createClient())
    .from("vouches")
    .delete()
    .eq("id", parsed.data.vouchId)
    .eq("author_profile_id", ctx.acting.profileId)
    .select("id");
  if (error) return fail("vouches.delete", error);
  if ((data?.length ?? 0) === 0) return gone();
  refresh();
  return { ok: true };
}

export async function saveTop8(input: unknown): Promise<VouchActionResult> {
  const parsed = top8OpSchema.safeParse(input);
  if (!parsed.success) return generic();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;
  const op = parsed.data;

  let current: string[];
  try {
    current = await getFeaturedIds(acting);
  } catch (e) {
    logDbError("vouches.top8.load", e as DbErr);
    return generic();
  }

  const next =
    op.op === "swap"
      ? swap(current, op.outId, op.inId)
      : op.op === "feature"
        ? feature(current, op.vouchId)
        : op.op === "unfeature"
          ? unfeature(current, op.vouchId)
          : op.op === "up"
            ? moveUp(current, op.vouchId)
            : moveDown(current, op.vouchId);

  let result: VouchActionResult;
  if (!next.ok) {
    const full = next.refusal === "full";
    result = {
      ok: false,
      message: t(full ? "vouch.error.top8Full" : "vouch.error.top8Changed", await getInterfaceLanguage()),
      ...(full ? { kind: "top8_full" as const } : {}),
    };
  } else if (!top8ListSchema.safeParse(next.ids).success) {
    result = await generic(); // a bug: the logic never builds such a list
  } else {
    const { error } = await (await createClient()).rpc("set_top8", { p_author: acting, p_vouch_ids: next.ids });
    result = error ? await fail("vouches.top8.save", error) : { ok: true };
  }
  revalidatePath("/vouches"); // on failure too: the page must re-read the stored list
  return result;
}

export async function setVouchHidden(input: { vouchId: string; hidden: boolean }): Promise<VouchActionResult> {
  const parsed = hideSchema.safeParse(input);
  if (!parsed.success) return generic();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const { error, data } = await (await createClient())
    .from("vouches")
    .update({ hidden_by_subject: parsed.data.hidden })
    .eq("id", parsed.data.vouchId)
    .eq("subject_profile_id", ctx.acting.profileId)
    .select("id");
  if (error) return fail("vouches.hide", error);
  if ((data?.length ?? 0) === 0) return gone();
  refresh();
  return { ok: true };
}
