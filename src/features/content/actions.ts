"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { t } from "@/lib/i18n";
import type { StringKey as MessageKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { LIMITS, newObjectName, sniffImage, targetEdge } from "./image";
import { BadImageError, processImage } from "./image-pipeline";
import { getMyPostForEdit } from "./queries";
import { idSchema, postSchema, readPostForm } from "./schema";
import { removeFiles, uploadImage } from "./storage";

export type ContentActionResult = { ok: true } | { ok: false; message: string };

type DbErr = { code?: string; message?: string } | null;

const say = async (key: MessageKey): Promise<ContentActionResult> => ({
  ok: false,
  message: t(key, await getInterfaceLanguage()),
});
const generic = () => say("error.generic");
const gone = () => say("content.error.gone");

async function fail(scope: string, error: NonNullable<DbErr>): Promise<ContentActionResult> {
  logDbError(scope, error);
  const mapped = mapDbError(error, "content");
  return say("key" in mapped ? (mapped.key as MessageKey) : "error.generic");
}

type Cover = { path: string } | { error: ContentActionResult } | null;

// Validates, strips and stores the optional cover in public-media. Null when no file was chosen.
async function storeCover(
  supabase: Awaited<ReturnType<typeof createClient>>,
  acting: string,
  fd: FormData,
): Promise<Cover> {
  const file = fd.get("cover");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > LIMITS.uploadBytes) return { error: await say("content.error.tooLarge") };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(bytes)) return { error: await say("content.error.badImage") };
  let data: Buffer;
  try {
    data = (await processImage(bytes, { maxEdge: targetEdge("writing") })).data;
  } catch (e) {
    if (e instanceof BadImageError) return { error: await say("content.error.badImage") };
    throw e;
  }
  const path = newObjectName(acting, "writing");
  if (!(await uploadImage(supabase, "public-media", path, data))) return { error: await generic() };
  return { path };
}

const postDetails = (title: string, body: string, cover: string | null): Json => ({
  title,
  body,
  ...(cover ? { cover_image_path: cover } : {}),
});

const refresh = (id?: string) => {
  revalidatePath("/", "layout"); // the profile Blog tab lists the post
  if (id) revalidatePath(`/p/${id}`);
};

export async function createPost(fd: FormData): Promise<ContentActionResult> {
  const parsed = postSchema.safeParse(readPostForm(fd));
  if (!parsed.success) return say("content.error.invalid");
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;
  const supabase = await createClient();

  const cover = await storeCover(supabase, acting, fd);
  if (cover && "error" in cover) return cover.error;
  const coverPath = cover ? cover.path : null;

  const { data, error } = await supabase.rpc("create_content_item", {
    p_owner: acting,
    p_type: "writing",
    p_details: postDetails(parsed.data.title, parsed.data.body, coverPath),
    p_audience: "public",
  });
  if (error || !data) {
    if (coverPath) await removeFiles(supabase, "public-media", [coverPath]);
    return error ? fail("content.post.create", error) : generic();
  }
  refresh(data);
  redirect(`/p/${data}`);
}

export async function updatePost(fd: FormData): Promise<ContentActionResult> {
  const id = idSchema.safeParse(fd.get("id"));
  const parsed = postSchema.safeParse(readPostForm(fd));
  if (!id.success || !parsed.success) return say("content.error.invalid");
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let current;
  try {
    current = await getMyPostForEdit(id.data, acting);
  } catch (e) {
    logDbError("content.post.load", e as DbErr);
    return generic();
  }
  if (!current) return gone();

  const supabase = await createClient();
  const cover = await storeCover(supabase, acting, fd);
  if (cover && "error" in cover) return cover.error;
  const newPath = cover ? cover.path : null;
  const coverPath = newPath ?? current.coverImagePath;

  const { data, error } = await supabase
    .from("content_items")
    .update({ details: postDetails(parsed.data.title, parsed.data.body, coverPath) })
    .eq("id", id.data)
    .eq("owner_profile_id", acting)
    .select("id");
  if (error || (data?.length ?? 0) === 0) {
    if (newPath) await removeFiles(supabase, "public-media", [newPath]);
    return error ? fail("content.post.update", error) : gone();
  }
  // Old cover goes only after the row points at the new one.
  if (newPath && current.coverImagePath) await removeFiles(supabase, "public-media", [current.coverImagePath]);
  refresh(id.data);
  redirect(`/p/${id.data}`);
}

export async function deletePost(input: { id: string }): Promise<ContentActionResult> {
  const id = idSchema.safeParse(input?.id);
  if (!id.success) return gone();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let current;
  try {
    current = await getMyPostForEdit(id.data, acting);
  } catch (e) {
    logDbError("content.post.load", e as DbErr);
    return generic();
  }
  if (!current) return gone(); // same answer for missing and not owned

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .delete()
    .eq("id", id.data)
    .eq("owner_profile_id", acting)
    .select("id");
  if (error) return fail("content.post.delete", error);
  if ((data?.length ?? 0) === 0) return gone();
  if (current.coverImagePath) await removeFiles(supabase, "public-media", [current.coverImagePath]);
  refresh(id.data);
  return { ok: true };
}
