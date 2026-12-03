import type { ButtonViewer } from "@/features/relationships/button-state";
import { logDbError } from "@/lib/supabase/errors";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Pure: who, if anyone, is recorded as having viewed this page.
export function shouldRecordView(args: {
  viewer: ButtonViewer;
  pageProfileId: string;
  prefetch: boolean;
}): { viewerId: string } | null {
  const { viewer, pageProfileId, prefetch } = args;
  if (viewer.kind !== "onboarded" || prefetch) return null;
  if (viewer.managedIds.includes(pageProfileId)) return null;
  return { viewerId: viewer.actingId };
}

// Fire and forget. Never throws; logs the error code or the error name only.
export async function recordView(
  supabase: Supabase,
  viewerId: string,
  pageProfileId: string,
): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_profile_view", {
      p_viewer: viewerId,
      p_viewed: pageProfileId,
    });
    if (!error) return;
    if (error.code === "PT422" && error.message.includes("profile_view.own_page")) return;
    logDbError("notifications.record_view", error);
  } catch (e) {
    console.error("[db] notifications.record_view", e instanceof Error ? e.name : "unknown");
  }
}
