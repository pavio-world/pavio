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
import { expiresInOf } from "./expiry";
import { getMyPhotoForEdit, getMyPostForEdit, getMyStatus } from "./queries";
import {
  idSchema,
  photoSchema,
  postSchema,
  readPhotoForm,
  readPostForm,
  readUpdateForm,
  updateSchema,
} from "./schema";
import { removeFiles, removeUnreferenced, uploadImage } from "./storage";
import { planUpdateClear, planUpdateSave } from "./update-logic";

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
  await removeUnreferenced(supabase, acting, "writing");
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
  await removeUnreferenced(supabase, acting, "writing");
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
  await removeUnreferenced(supabase, acting, "writing");
  refresh(id.data);
  return { ok: true };
}

const refreshGallery = () => revalidatePath("/", "layout"); // the profile Gallery tab lists photos

export async function uploadPhoto(fd: FormData): Promise<ContentActionResult> {
  const parsed = photoSchema.safeParse(readPhotoForm(fd));
  const file = fd.get("photo");
  if (!parsed.success || !(file instanceof File) || file.size === 0) return say("content.error.invalid");
  if (file.size > LIMITS.uploadBytes) return say("content.error.tooLarge");
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(bytes)) return say("content.error.badImage");
  let data: Buffer;
  try {
    data = (await processImage(bytes, { maxEdge: targetEdge("gallery") })).data;
  } catch (e) {
    if (e instanceof BadImageError) return say("content.error.badImage");
    throw e;
  }

  const supabase = await createClient();
  const path = newObjectName(acting, "gallery");
  if (!(await uploadImage(supabase, "private-media", path, data))) return generic();

  const { caption, audience } = parsed.data;
  const { error } = await supabase.rpc("create_content_item", {
    p_owner: acting,
    p_type: "gallery",
    p_details: { image_path: path, ...(caption ? { caption } : {}) },
    p_audience: audience,
    ...(parsed.data.audience === "circles" ? { p_circle_ids: parsed.data.circleIds } : {}),
  });
  if (error) {
    await removeFiles(supabase, "private-media", [path]);
    return fail("content.photo.create", error);
  }
  await removeUnreferenced(supabase, acting, "gallery");
  refreshGallery();
  return { ok: true };
}

export async function updatePhoto(fd: FormData): Promise<ContentActionResult> {
  const id = idSchema.safeParse(fd.get("id"));
  const parsed = photoSchema.safeParse(readPhotoForm(fd));
  if (!id.success || !parsed.success) return say("content.error.invalid");
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let current;
  try {
    current = await getMyPhotoForEdit(id.data, acting);
  } catch (e) {
    logDbError("content.photo.load", e as DbErr);
    return generic();
  }
  if (!current?.imagePath) return gone();

  const supabase = await createClient();
  const { caption } = parsed.data;
  const { data, error } = await supabase
    .from("content_items")
    .update({ details: { image_path: current.imagePath, ...(caption ? { caption } : {}) } })
    .eq("id", id.data)
    .eq("owner_profile_id", acting)
    .select("id");
  if (error) return fail("content.photo.update", error);
  if ((data?.length ?? 0) === 0) return gone();

  const { error: audienceError } = await supabase.rpc("set_item_audience", {
    p_item_id: id.data,
    p_audience: parsed.data.audience,
    ...(parsed.data.audience === "circles" ? { p_circle_ids: parsed.data.circleIds } : {}),
  });
  if (audienceError) return fail("content.photo.audience", audienceError);
  refreshGallery();
  return { ok: true };
}

export async function deletePhoto(input: { id: string }): Promise<ContentActionResult> {
  const id = idSchema.safeParse(input?.id);
  if (!id.success) return gone();
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let current;
  try {
    current = await getMyPhotoForEdit(id.data, acting);
  } catch (e) {
    logDbError("content.photo.load", e as DbErr);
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
  if (error) return fail("content.photo.delete", error);
  if ((data?.length ?? 0) === 0) return gone();
  // Row is gone; a failed file removal is logged by name and left for removeUnreferenced.
  if (current.imagePath) await removeFiles(supabase, "private-media", [current.imagePath]);
  await removeUnreferenced(supabase, acting, "gallery");
  refreshGallery();
  return { ok: true };
}

export async function saveUpdate(fd: FormData): Promise<ContentActionResult> {
  const parsed = updateSchema.safeParse(readUpdateForm(fd));
  if (!parsed.success) return say("content.error.invalid");
  const file = fd.get("photo");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > LIMITS.uploadBytes) return say("content.error.tooLarge");
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let data: Buffer | null = null;
  if (hasFile) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!sniffImage(bytes)) return say("content.error.badImage");
    try {
      data = (await processImage(bytes, { maxEdge: targetEdge("status") })).data;
    } catch (e) {
      if (e instanceof BadImageError) return say("content.error.badImage");
      throw e;
    }
  }

  let previous;
  try {
    previous = await getMyStatus(acting);
  } catch (e) {
    logDbError("content.update.load", e as DbErr);
    return generic();
  }

  const supabase = await createClient();
  let path: string | null = null;
  if (data) {
    path = newObjectName(acting, "status");
    if (!(await uploadImage(supabase, "private-media", path, data))) return generic();
  }
  const plan = planUpdateSave(previous?.imagePath ?? null, path);

  const { text, emoji, place, expiresIn, audience } = parsed.data;
  const expires = expiresInOf(expiresIn);
  const { error } = await supabase.rpc("create_content_item", {
    p_owner: acting,
    p_type: "status",
    p_details: {
      text,
      ...(emoji ? { emoji } : {}),
      ...(place ? { place } : {}),
      ...(path ? { image_path: path } : {}),
      ...(expires ? { expires_in: expires } : {}),
    },
    p_audience: audience,
    ...(parsed.data.audience === "circles" ? { p_circle_ids: parsed.data.circleIds } : {}),
  });
  if (error) {
    await removeFiles(supabase, "private-media", plan.deleteOnFailure);
    return fail("content.update.save", error);
  }
  await removeFiles(supabase, "private-media", plan.deleteAfterSuccess);
  await removeUnreferenced(supabase, acting, "status");
  refreshGallery();
  return { ok: true };
}

export async function clearUpdate(): Promise<ContentActionResult> {
  const ctx = await getActingContext();
  if (!ctx) return generic();
  const acting = ctx.acting.profileId;

  let previous;
  try {
    previous = await getMyStatus(acting);
  } catch (e) {
    logDbError("content.update.load", e as DbErr);
    return generic();
  }
  if (!previous) return { ok: true }; // nothing to clear

  const supabase = await createClient();
  const { error } = await supabase
    .from("content_items")
    .delete()
    .eq("id", previous.id)
    .eq("owner_profile_id", acting)
    .eq("content_type", "status");
  if (error) return fail("content.update.clear", error);
  await removeFiles(supabase, "private-media", planUpdateClear(previous.imagePath).deleteAfterSuccess);
  await removeUnreferenced(supabase, acting, "status");
  refreshGallery();
  return { ok: true };
}
