import "server-only";
import type { ButtonPage, ButtonRelationship, ButtonViewer } from "@/features/relationships/button-state";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { decideVouchButton, type VouchState } from "./button-state";

// Granted columns only. Never select audience, hidden_by_subject or updated_at from `vouches`.
// Reads throw on a database error; the route logs the scope and code.
export type WrittenVouch = { id: string; subjectId: string; body: string; position: number | null; createdAt: string };
export type ReceivedVouch = { id: string; authorId: string; body: string; hidden: boolean; createdAt: string };

const WRITTEN_COLUMNS = "id, subject_profile_id, body, top8_position, created_at";

type WrittenRow = {
  id: string;
  subject_profile_id: string;
  body: string;
  top8_position: number | null;
  created_at: string;
};

function toWritten(r: WrittenRow): WrittenVouch {
  return { id: r.id, subjectId: r.subject_profile_id, body: r.body, position: r.top8_position, createdAt: r.created_at };
}

export async function getWrittenVouches(authorId: string): Promise<WrittenVouch[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vouches")
    .select(WRITTEN_COLUMNS)
    .eq("author_profile_id", authorId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(toWritten);
}

export async function getFeaturedIds(authorId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vouches")
    .select("id, top8_position")
    .eq("author_profile_id", authorId)
    .not("top8_position", "is", null)
    .order("top8_position", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => r.id);
}

export async function getVouchForEdit(vouchId: string, authorId: string): Promise<WrittenVouch | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vouches")
    .select(WRITTEN_COLUMNS)
    .eq("id", vouchId)
    .eq("author_profile_id", authorId)
    .maybeSingle();
  if (error) throw error;
  return data ? toWritten(data) : null;
}

export async function findMyVouchAbout(authorId: string, subjectId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vouches")
    .select("id")
    .eq("author_profile_id", authorId)
    .eq("subject_profile_id", subjectId)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function getVouchAudience(
  vouchId: string,
): Promise<{ audience: Database["public"]["Enums"]["audience"]; circleIds: string[] } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("item_audience", { p_item_id: vouchId });
  if (error) throw error;
  const row = data?.[0];
  return row ? { audience: row.audience, circleIds: row.circle_ids ?? [] } : null;
}

// The only source of `hidden`.
export async function getReceivedVouches(subjectId: string): Promise<ReceivedVouch[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_received_vouches", { p_subject: subjectId });
  if (error) throw error;
  return (data ?? [])
    .map((r) => ({
      id: r.vouch_id,
      authorId: r.author_profile_id,
      body: r.body,
      hidden: r.hidden_by_subject,
      createdAt: r.created_at,
    }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

export async function getVouchState(
  viewer: ButtonViewer,
  page: ButtonPage,
  rel: ButtonRelationship,
  options?: { prefetch?: boolean },
): Promise<{ state: VouchState; vouchId: string | null }> {
  // shortcut: decide once without a read; only look up the vouch when the answer could be "edit".
  // A prefetch makes no lookup, so it can never show "edit".
  let vouchId: string | null = null;
  if (
    !options?.prefetch &&
    viewer.kind === "onboarded" &&
    !viewer.managedIds.includes(page.id) &&
    !(viewer.actingType === "business" && page.type === "person")
  ) {
    vouchId = await findMyVouchAbout(viewer.actingId, page.id);
  }
  return { state: decideVouchButton(viewer, page, rel, vouchId), vouchId };
}
