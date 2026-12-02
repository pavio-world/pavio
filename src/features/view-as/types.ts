import type { StringKey } from "@/lib/i18n";
import type { Database } from "@/lib/supabase/types";

type Enums = Database["public"]["Enums"];

// One row of `view_as`, with the nulls the generated type leaves out.
// It has no field for a circle id, a circle name or `hidden_by_subject`: view_as returns none of them.
export type ViewAsRow = {
  section: string; // 'content' | 'top8' | 'received'; treated as an open string
  item_id: string;
  content_type: Enums["content_type"] | null;
  author_profile_id: string;
  subject_profile_id: string | null;
  audience: Enums["audience"] | null; // never shown
  details: unknown; // jsonb; read only by excerptOf
  body: string | null;
  top8_position: number | null;
  created_at: string;
  expires_at: string | null;
  story_label_kind: Enums["story_label_kind"] | null;
  story_label_text: string | null;
};

export type ViewerKind = "stranger" | "connection" | "follower";

export type ViewerOption = {
  profileId: string;
  kind: "connection" | "follower";
  displayName: string;
  handle: string;
};

export type SimulatedViewer = { kind: "stranger" } | ViewerOption;

export type SectionGroups = {
  writing: ViewAsRow[];
  gallery: ViewAsRow[];
  status: ViewAsRow[];
  content: ViewAsRow[]; // stories and any other content type
  top8: ViewAsRow[];
  received: ViewAsRow[];
  other: ViewAsRow[];
};

export type PreviewState =
  | { kind: "error"; messageKey: StringKey; viewer: SimulatedViewer | null }
  | { kind: "empty"; viewer: SimulatedViewer; groups: SectionGroups }
  | { kind: ViewerKind; viewer: SimulatedViewer; groups: SectionGroups };
