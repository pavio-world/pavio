import type { StringKey } from "@/lib/i18n";
import type { CardProfile } from "@/features/profiles/card-profiles";
import { HANDLE_REGEX } from "@/features/onboarding/schema";
import { KNOWN_TYPES, type KnownType } from "./constants";

type DotColour = CardProfile["dotColour"];
type CardLike = Pick<CardProfile, "handle" | "displayName" | "dotColour">;

export type Raw = {
  id: string;
  type: string;
  actor_profile_id: string | null;
  data: unknown;
  read_at: string | null;
  created_at: string;
};

export type Row = {
  id: string;
  unread: boolean;
  name: string | null; // null: the component shows the neutral name (none for the weekly row)
  avatar: { name: string; colour: DotColour } | null;
  sentence: { key: StringKey; n?: number };
  weekRange: { start: string; end: string } | null;
  when: string;
  target: string | null;
};

// A snapshot has no colour, so a fixed one stands in.
const SNAPSHOT_COLOUR: DotColour = "lagoon";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const SENTENCE: Record<Exclude<KnownType, "weekly_search_appearances">, StringKey> = {
  connection_request: "notifications.connection_request",
  connection_accepted: "notifications.connection_accepted",
  new_follower: "notifications.new_follower",
  vouch_received: "notifications.vouch_received",
  profile_viewed: "notifications.profile_viewed",
};

const str = (r: Record<string, unknown>, k: string): string | null => {
  const v = r[k];
  return typeof v === "string" && v !== "" ? v : null;
};

const isDate = (s: string | null): s is string =>
  s !== null && DATE.test(s) && new Date(`${s}T00:00:00Z`).toJSON()?.startsWith(s) === true;

const handlePath = (h: string | null | undefined) => (h && HANDLE_REGEX.test(h) ? `/${h}` : null);

export function buildRow(
  n: Raw,
  cards: ReadonlyMap<string, CardLike>,
  actingHandle: string | null,
): Row | null {
  if (!(KNOWN_TYPES as readonly string[]).includes(n.type)) return null;
  const type = n.type as KnownType;
  const data: Record<string, unknown> =
    typeof n.data === "object" && n.data !== null && !Array.isArray(n.data)
      ? (n.data as Record<string, unknown>)
      : {};
  const base = { id: n.id, unread: n.read_at === null, when: n.created_at };

  if (type === "weekly_search_appearances") {
    const count = data.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return null;
    const start = str(data, "week_start");
    const end = str(data, "week_end");
    return {
      ...base,
      name: null,
      avatar: null,
      sentence: { key: count === 1 ? "notifications.weeklyOne" : "notifications.weeklyOther", n: count },
      weekRange: isDate(start) && isDate(end) ? { start, end } : null,
      target: handlePath(actingHandle) ?? "/search",
    };
  }

  const card = n.actor_profile_id ? cards.get(n.actor_profile_id) : undefined;
  const name = n.actor_profile_id ? (card?.displayName ?? str(data, "actor_display_name")) : null;
  const sentence = { key: SENTENCE[type] };
  const noWeek = { weekRange: null };

  if (!name) return { ...base, ...noWeek, name: null, avatar: null, sentence, target: null };

  const target =
    type === "connection_request"
      ? "/connections"
      : type === "vouch_received"
        ? "/vouches?tab=received"
        : handlePath(card?.handle ?? str(data, "actor_handle"));

  return {
    ...base,
    ...noWeek,
    name,
    avatar: { name, colour: card?.dotColour ?? SNAPSHOT_COLOUR },
    sentence,
    target,
  };
}
