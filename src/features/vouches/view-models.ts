import type { CardProfile } from "@/features/profiles/card-profiles";
import { excerptOf } from "@/features/view-as/excerpt";
import type { ViewAsRow } from "@/features/view-as/types";

// Pure display models. The card models and the written row carry no hidden flag, audience or circle field.
// Only the received row has `hidden`, and only the subject's Received_Tab builds it.
type Person = {
  href: string | null; // `/<handle>`, null when the profile is unknown
  name: string | null;
  handle: string | null;
  dotColour: CardProfile["dotColour"] | null;
};

export type Top8CardModel = Person & { excerpt: string | null };
export type EndorsementCardModel = Person & { text: string };
export type WrittenRowModel = Person & {
  id: string;
  body: string;
  position: number | null;
  createdAt: string;
  narrowed: boolean; // audience is not public; the author alone sees it
};
export type ReceivedRowModel = Person & { id: string; body: string; createdAt: string; hidden: boolean };

// Structural inputs, equal to WrittenVouch and ReceivedVouch in queries.ts (server only, so not imported here).
type WrittenInput = { id: string; body: string; position: number | null; createdAt: string };
type ReceivedInput = { id: string; body: string; createdAt: string; hidden: boolean };

function person(p: CardProfile | null): Person {
  return p
    ? { href: `/${encodeURIComponent(p.handle)}`, name: p.displayName, handle: p.handle, dotColour: p.dotColour }
    : { href: null, name: null, handle: null, dotColour: null };
}

export function toTop8Card(row: ViewAsRow, subject: CardProfile | null): Top8CardModel {
  return { ...person(subject), excerpt: excerptOf(row) };
}

export function toEndorsementCard(row: ViewAsRow, author: CardProfile | null): EndorsementCardModel {
  return { ...person(author), text: row.body ?? "" };
}

export function toWrittenRow(v: WrittenInput, subject: CardProfile | null, narrowed: boolean): WrittenRowModel {
  return { ...person(subject), id: v.id, body: v.body, position: v.position, createdAt: v.createdAt, narrowed };
}

export function toReceivedRow(v: ReceivedInput, author: CardProfile | null): ReceivedRowModel {
  return { ...person(author), id: v.id, body: v.body, createdAt: v.createdAt, hidden: v.hidden };
}
