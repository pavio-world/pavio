import "server-only";
import { getCardProfiles, type CardProfile } from "@/features/profiles/card-profiles";
import { signPageMedia } from "@/features/profiles/page-media";
import { getProfilePhotos } from "@/features/profiles/photos";
import { getPageRows } from "@/features/profiles/page-rows";
import { getMyRelationships } from "@/features/relationships/queries";
import type { ViewAsRow } from "@/features/view-as/types";

const CAP = 12;

export type HomeData = {
  people: CardProfile[];
  updates: Array<{ owner: CardProfile; row: ViewAsRow }>;
  media: Map<string, string | null>;
  photos: Map<string, string>;
};

// shortcut: one page_items call per connection (12 at most); a single database function replaces this if Home gets slow.
// page_items decides what the viewer may see, so no visibility rule lives here.
export async function getHomeData(actingId: string): Promise<HomeData> {
  const empty: HomeData = { people: [], updates: [], media: new Map(), photos: new Map() };
  try {
    const rels = await getMyRelationships(actingId);
    const ids = [...new Set(rels.filter((r) => r.status === "accepted" && r.type === "connection").map((r) => r.other_profile_id))].slice(0, CAP);
    const [cards, pages, photos] = await Promise.all([getCardProfiles(ids), Promise.all(ids.map((id) => getPageRows(id, actingId))), getProfilePhotos(ids)]);
    const updates = ids.flatMap((id, i) => {
      const owner = cards.get(id);
      const page = pages[i];
      const row = page.ok ? page.rows.find((r) => r.content_type === "status") : undefined;
      return owner && row ? [{ owner, row }] : [];
    });
    return {
      people: ids.flatMap((id) => cards.get(id) ?? []),
      updates,
      media: await signPageMedia(updates.map((u) => u.row)),
      photos,
    };
  } catch (e) {
    console.error("[db] home", e instanceof Error ? e.name : "error");
    return empty;
  }
}
