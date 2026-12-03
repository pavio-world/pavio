"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flags } from "@/config/flags";
import { getActingContext } from "@/features/acting-as/helper";
import { LIMITS, newObjectName, sniffImage, targetEdge } from "@/features/content/image";
import { BadImageError, processImage } from "@/features/content/image-pipeline";
import { removeFiles, removeUnreferenced, uploadImage } from "@/features/content/storage";
import { getPageRows } from "@/features/profiles/page-rows";
import { t } from "@/lib/i18n";
import type { StringKey as MessageKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";
import { getMyStoryForEdit } from "./queries";
import { readStoryForm, storySchema } from "./schema";
import { MAX_ACTIVE_STORIES, activeStoriesOf } from "./view-model";

export type StoryActionResult = { ok: true } | { ok: false; message: string };

const say = async (key: MessageKey): Promise<StoryActionResult> => ({
  ok: false,
  message: t(key, await getInterfaceLanguage()),
});

export async function createStory(fd: FormData): Promise<StoryActionResult> {
  if (!flags.stories) return say("error.generic");

  const file = fd.get("photo");
  const hasPhoto = file instanceof File && file.size > 0;
  const parsed = storySchema(hasPhoto).safeParse(readStoryForm(fd));
  if (!parsed.success) {
    const empty = !hasPhoto && !parsed.error.issues.some((i) => i.path.length > 0);
    return say(empty ? "content.error.storyEmpty" : "content.error.invalid");
  }

  const ctx = await getActingContext();
  if (!ctx) return say("error.generic");
  const acting = ctx.acting.profileId;

  // Cap check comes before any file is read or stored.
  const own = await getPageRows(acting, acting);
  if (!own.ok) return say("error.generic");
  if (activeStoriesOf(own.rows, new Date().toISOString()).length >= MAX_ACTIVE_STORIES) {
    return say("content.error.storyLimit");
  }

  let data: Buffer | null = null;
  if (hasPhoto) {
    if (file.size > LIMITS.uploadBytes) return say("content.error.tooLarge");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!sniffImage(bytes)) return say("content.error.badImage");
    try {
      data = (await processImage(bytes, { maxEdge: targetEdge("story") })).data;
    } catch (e) {
      if (e instanceof BadImageError) return say("content.error.badImage");
      throw e;
    }
  }

  const supabase = await createClient();
  let path: string | null = null;
  if (data) {
    path = newObjectName(acting, "story");
    if (!(await uploadImage(supabase, "private-media", path, data))) return say("error.generic");
  }

  const { text, background, audience } = parsed.data;
  // No expiry, owner path or client-chosen time is sent: the database sets expires_at.
  const { error } = await supabase.rpc("create_content_item", {
    p_owner: acting,
    p_type: "story",
    p_details: {
      ...(text ? { text } : {}),
      ...(background ? { background } : {}),
      ...(path ? { image_path: path } : {}),
    },
    p_audience: audience,
    ...(parsed.data.audience === "circles" ? { p_circle_ids: parsed.data.circleIds } : {}),
  });
  if (error) {
    if (path) await removeFiles(supabase, "private-media", [path]);
    logDbError("stories.create", error);
    const mapped = mapDbError(error, "content");
    return say("key" in mapped ? (mapped.key as MessageKey) : "error.generic");
  }
  await removeUnreferenced(supabase, acting, "story");
  revalidatePath("/", "layout");
  redirect("/home");
}

export async function deleteStory(input: { id: string }): Promise<StoryActionResult> {
  if (!flags.stories) return say("error.generic");
  // One message for a bad id, a missing story and another profile's story.
  const id = uuidSchema.safeParse(input?.id);
  if (!id.success) return say("content.error.gone");
  const ctx = await getActingContext();
  if (!ctx) return say("error.generic");
  const acting = ctx.acting.profileId;

  let current;
  try {
    current = await getMyStoryForEdit(id.data, acting);
  } catch (e) {
    logDbError("stories.load", e as { code?: string; message?: string });
    return say("error.generic");
  }
  if (!current) return say("content.error.gone");

  const supabase = await createClient();
  // story_views rows go through the existing cascade.
  const { data, error } = await supabase
    .from("content_items")
    .delete()
    .eq("id", id.data)
    .eq("owner_profile_id", acting)
    .eq("content_type", "story")
    .select("id");
  if (error) {
    logDbError("stories.delete", error);
    return say("error.generic");
  }
  if ((data?.length ?? 0) === 0) return say("content.error.gone");
  // Row is gone; a failed file removal is logged by name and left for removeUnreferenced.
  if (current.imagePath) await removeFiles(supabase, "private-media", [current.imagePath]);
  await removeUnreferenced(supabase, acting, "story");
  revalidatePath("/", "layout");
  return { ok: true };
}
