# Design Document

## Overview

Spec 08 adds posting, viewing, the seen state and the screens for stories. The Database side is finished (Spec 00 Requirements 11 to 13): the `story` content type, the fixed 24 hour expiry, `create_content_item`, `set_item_audience`, `can_view`, `story_label`, `story_views`, the `story` file kind in `private-media`, and `page_items`, which already returns `expires_at`, `story_label_kind` and `story_label_text`. This spec adds **no migration**. Every function it calls already exists; if a gap is found that truly needs one, the developer writes the reason, the SQL and the tests and asks Dominic first (Requirement 33), but none is planned here.

It adds:

- the Story_Composer at `/home/story` (an `(app)` route, nested so no new reserved word is needed);
- the Story_Viewer at `/[handle]/stories?id=<uuid>` (a route nested under the handle segment, not a top level route, so Requirement 30.1 holds with no migration);
- the Home_Story_Row at the top of `/home`, built with no migration (Requirement 8.8, open question 3, path (a));
- the Story_Ring on `ProfileHeader`, reusing the `page_items` rows the profile page already fetches;
- the `story` renderer in the shared `SectionList` registry, so the profile page body and View as show the same story card (Requirement 23);
- the View_Recorder (`story_views` insert) and the owner only Viewer_List;
- the pure `isStoryActive` function, used everywhere a story is filtered;
- the Stories_Flag gate, caching and routing entries, the Privacy page line and version bump, and English and Swahili strings.

It builds no video or audio, no replies or reactions, no story notifications, no stickers or drawing, no highlights or archive, no group audience, no automatic advance in the first version, and no audience change after posting in the first version (both are the first two cuts, Requirement 35).

## Facts verified in the repository

These add to or correct the requirements' own fact list, checked against the code and migrations on `main` (branch `spec/08-stories` already exists and is checked out).

1. **`content_details_valid` for a story** (`20261126002318_create_content_vouches_and_can_view.sql`): needs `image_path` or `text` (not both required, but at least one); `image_path`'s middle path segment must be `story`; `text` is 1 to 280 UTF‑8 code points; `background` is any string or absent — the database does not restrict it to a fixed list, so the app must (Requirement 1.5, 1.6).
2. **Expiry.** `content_items_expiry_by_type` (`20261202222455_status_photo_place_expiry.sql`) requires a story to have `expires_at`. `private.content_items_before_write` sets it to `created_at + 24 hours` on insert for an API caller and never lets an API update change `created_at` or `expires_at` (it keeps the old value on any update). Only a trusted caller (seed, tests, no API claims) may back date.
3. **`page_items` already returns everything a story screen needs** (`20261126032421_create_page_items_and_view_as.sql`): `expires_at`, `story_label_kind`, `story_label_text`, `details`, `created_at`, `content_type`. It returns the owner's own **expired** stories to the owner (no filter by expiry in the function), so the app must apply `isStoryActive` even for the owner (Requirement 17.2). `audience` is returned only when the viewer is the owner.
4. **`story_label`** (`20261126024737_create_story_label.sql`) is already wired through `storyLabelText` (`src/features/view-as/story-label.ts`) and tested (`story-label.test.ts`). Nothing new is needed here beyond reusing it inside the new Story_Viewer and `StoryCard`.
5. **`story_views`** (`20261126021957_create_story_views.sql`): `authenticated` has `select` and `insert (story_id, viewer_profile_id)` only, no update, no delete, no `anon` grant. The insert policy requires `acts_as(viewer_profile_id)` and `can_view(story_id, viewer_profile_id)`, so a client side `upsert(..., { onConflict: "story_id,viewer_profile_id", ignoreDuplicates: true })` naturally "ignores a duplicate" (Requirement 19.1) through the unique constraint plus `ignoreDuplicates`. The select policy allows a row when the login acts as the viewer or acts as the story's owner — exactly what the seen state read and the owner's Viewer_List need, with no new function.
6. **Storage.** `private.media_kind_allowed` (`20261126155546_create_storage_buckets.sql`) already allows the kind `story` in `private-media`. The storage select policy matches `image_path` of a referencing `content_items` row, so a signed URL for a story photo already works the same way as gallery once the app signs the right path. Nothing in storage needs a migration.
7. **`pathsToSign`** (`src/features/profiles/media-paths.ts`) currently returns only `gallery` and `status` paths. It needs one more allowed `content_type`, `"story"` — a pure, local change, no new function.
8. **`removeUnreferenced`** (`src/features/content/storage.ts`) takes `kind: "gallery" | "status" | "writing"`. It needs `"story"` added to that union and to the one branch that decides the bucket (private-media, same as gallery). Its reference set already comes from `pathsToSign(getPageRows(...).rows)`, so adding `"story"` to `pathsToSign` is also what makes the sweep recognise story files as referenced.
9. **`ImageKind`** (`src/features/content/image.ts`) is `"gallery" | "status" | "writing"`. It needs `"story"` added, with `targetEdge("story") = 2048` (same edge as gallery, per the brief).
10. **Registry.** `RENDERERS` (`src/features/view-as/registry.ts`) has no `story` entry; `RegistryKey` already includes `"story"` and `CONTENT_KEYS` in `lookupRenderer` already includes `"story"`, so adding one line (`story: StoryCard`) is enough to stop the Generic_Card fallback. `groupRows` already buckets any `section === "content"` row whose `content_type` is not `writing`/`gallery`/`status` into `groups.content`, so story rows already land in the `content` group with no change there.
11. **The profile page already signs every row it has, not just gallery/status.** `src/app/(public)/[handle]/page.tsx` calls `signPageMedia(pageRows.rows)` over the whole row set once per render. Extending `pathsToSign` to accept `story` paths therefore signs story photos for the profile page body (the `StoryCard` in the `content` section) **with no change to the page itself**.
12. **The profile page already fetches exactly the rows the ring needs.** `getPageRows(profile.id, viewerId, { prefetch })` is called once per render regardless of viewer kind, including a signed out visitor (`viewerId = null`). The Story_Ring on `/[handle]` can therefore be built by filtering `pageRows.rows` for `content_type === "story" && isStoryActive(...)`, **with no extra database call**.
13. **`getMyRelationships(actingId)`** (`src/features/relationships/queries.ts`) returns `{ other_profile_id, type, status, direction, created_at, other_display_name, other_handle, other_type, relationship_id }[]` through `my_relationships`. This is already read by `/[handle]` and `/view-as`; the Home_Story_Row reuses it to find candidate owners (accepted connections, and businesses the Acting_Profile follows, i.e. `type === "follow" && direction === "outgoing"`).
14. **No function returns stories for several owners at once.** The only way to check "does this owner have an Active_Story I may see" without a migration is one `page_items(owner, viewer)` call per candidate owner (open question 3, path (a), decided). This is the one place this spec reads more data than it displays: each call returns the owner's whole page (content, Top 8, received), not only stories, because no narrower function exists yet.
15. **`AudienceFields`** (`src/features/content/audience-fields.tsx`) already renders public, connections and circles with a required-circle guard, and takes `circles: { id, label }[]` from `listCircleChoices`. It needs no change. The all followers circle already appears in `listCircleChoices` for a business acting profile because it is a normal row in `circles` (`is_all_followers`), so "offer all followers as a circle choice" (Requirement 2.3) is already true with no extra code.
16. **`UploadForm`** and `downscaleImage` already take a `kind: ImageKind`, so adding `"story"` to that union is also what the browser side downscale needs; no new client component.
17. **`network-only.ts`** has no import from `next/*` and is bundled by the service worker route with esbuild (decision 008), so it must stay a pure, self contained module with its own regexes, matching the existing style (no shared import from `proxy.ts`).
18. **`robots.ts`** disallow list is a flat string array fed straight into `MetadataRoute.Robots`, which Next.js renders as plain `robots.txt` lines. A `*` wildcard segment (`/*/stories`) is valid robots.txt syntax understood by Google, Bing and other major crawlers, and is the only way to disallow a path nested under every possible handle without listing each handle.
19. **`reserved-handles.test.ts`** (`src/lib/supabase/reserved-handles.test.ts`) walks `src/app` and pushes a route name only for the directory itself, not for anything nested two or more levels inside an ordinary (non group) folder. A composer nested at `src/app/(app)/home/story/` therefore adds no new top level name needing a reserved word: `home` is already reserved and the folder `story` under it is never visited by `appNames` as a route name in its own right (confirmed by reading the function: it recurses into route groups `(...)` only, and for an ordinary directory it records that directory's own name and does **not** descend further).
20. **`isAppRoute`, `isNetworkOnly` and `robots.ts`'s plain prefix entries already cover anything starting with `/home/`.** `APP_ROUTES` includes `/home` and the check is `pathname === p || pathname.startsWith(p + "/")`; `NETWORK_ONLY_PREFIXES` includes `/home` with the same prefix rule; `robots.ts`'s disallow list has a plain `"/home"` entry with no `$` anchor, which blocks everything under it too. The Story_Composer at `/home/story` is therefore already signed-in gated, `private, no-store`, network only and disallowed, with **zero new entries** in any of the three files.
21. **`isProfilePath`** matches exactly one path segment (`^\/[a-z][a-z0-9_]{2,29}$`), so it does not cover `/[handle]/stories`. A new matcher is needed in `proxy.ts`, and a new regex (self contained, no cross import) in `network-only.ts`.
22. **`getCardProfiles`** already returns `{ id, handle, displayName, dotColour }` and is the existing, silence tested way to look up names and avatars for the Viewer_List (Requirement 21.1), exactly as it already does for Top 8 and received vouches.
23. **`ConfirmDialog`** (`src/components/confirm-dialog.tsx`) is the existing native `<dialog>` wrapper used for every other destructive action (circle delete, relationship remove). Story delete reuses it unchanged.
24. **`after()`** usage is already proven for `record_profile_view` (decision 030): the Supabase client is created during render (reads cookies then) and handed to a callback that touches no request API. The same pattern is reused for `story_views` inserts.
25. **`site.legal.privacyVersion`** is `"2026-12-03"` (bumped by spec 07). Spec 08 bumps it again when the Viewer_List line is added (Requirement 22.2), to `"2026-12-04"`.
26. **Seed data** already has an Active_Story for Amina (family circle), one for Kahawa Corner (all followers) and one expired one for Zawadi (`supabase/seed/seed.ts`, confirmed present; a seed run refreshes `created_at`/`expires_at` because `content_items_before_write` lets a trusted caller back date).

## Conflicts found

1. **Requirement 13.3 implies the route takes an id-like parameter**, but open question 2's resolution only names the route `/[handle]/stories` with no parameter. This design resolves it: the route takes an optional `?id=<uuid>` query parameter naming one Active_Story to show. Absent, it defaults to the first Unseen story (oldest unseen first) or, if none are unseen, the oldest story. An `id` that fails `uuidSchema`, or that does not match any Active_Story the viewer may see, gives the same Not_Available_State as a missing or expired story (Requirement 13.1, 13.3). This also gives Next and Previous something stable to link to (the neighbouring story's id in the oldest-first list) that survives a story expiring between two requests better than a numeric index would.
2. **Requirement 11.1 ("full screen overlay") versus the house style of server rendered pages with native fallbacks.** Every other multi step flow in Pavio (vouches pagination, notification paging) is server rendered with plain links and works with no JavaScript. The Story_Viewer follows the same rule: each request shows exactly one story, styled full screen with the glass effect; Next, Previous and Close are `<Link prefetch={false}>` elements that work with no JavaScript, and a small client script progressively adds `ArrowLeft`/`ArrowRight`/`Escape` keyboard shortcuts that call the same hrefs through the router. This also makes "one view recorded per Story shown" trivial: one request renders one story, so recording it in `after()` of that render is exactly "shown," with no risk of recording a story the viewer only scrolled past in a single bigger payload.
3. **Requirement 19.6 allows "a client call that does not block showing the Story."** With the one-story-per-request design (Conflict 2), the server side `after()` pattern already proven for profile views (decision 030) is simpler than adding a client call, so this design keeps the view recorder entirely server side. No new client write path is introduced.

## Assumptions (open questions, already resolved in requirements.md)

| Open question | Used answer | Section |
|---|---|---|
| 1 Row and ring placement | Home_Story_Row at the top of `/home`; ring on `ProfileHeader`. | Architecture, Components |
| 2 Viewer route | `/[handle]/stories?id=<uuid>`, one story per request (Conflict 1, 2). | Architecture |
| 3 Home row without a migration | Path (a): at most 20 candidate owners, one `page_items` call each, plus one own call and one `story_views` read. | Components §4 |
| 4 Composer fields | Photo, text or both; at least one required. | Components §2 |
| 5 Active story cap | 10, checked by counting the Acting_Profile's own `page_items` rows of type `story` that pass `isStoryActive`; a stated race shortcut. | Components §2 |
| 6 Owner keeps no view of expired stories | `isStoryActive` is applied to the owner's own rows everywhere, including the Viewer_List and the composer's cap count. | Components §3, §7 |
| 7 Viewer list in v1 | Yes, built; first thing cut if time runs short, view recording stays. | Components §6 |
| 8 Automatic advance | Not built. First thing cut (already not built, so nothing to remove later). | — |

## Architecture

### Layering

```
Pure (no database, no request, no Date.now() except one explicit `now` passed in):
  src/features/stories/active.ts         isStoryActive, nowIso (one evaluation point per request)
  src/features/stories/schema.ts         Zod: story details, background enum, audience
  src/features/stories/view-model.ts     row -> StoryViewModel, ring state, ordering, Home_Story_Row shape
  src/features/stories/record-decision.ts  shouldRecordStoryView (pure)
  src/features/stories/background.ts     BACKGROUND_NAMES, class lookup, contrast table

Server only (import "server-only" or "use server"):
  src/features/stories/queries.ts        getMyActiveStoryCount, getHomeStoryRowData, getStoryViewerData,
                                          getStoryViewers (owner only), getMyStorySeenIds
  src/features/stories/actions.ts        createStory, deleteStory
  src/features/stories/record-view.ts    recordStoryView (after() callback, mirrors decision 030)

Client (minimal):
  src/features/stories/story-form.tsx    composer form (uses the existing UploadForm pattern)
  src/features/stories/story-keys.tsx    tiny keydown handler for the viewer (progressive enhancement)

Shared / reused unchanged:
  story-label.ts, page-rows.ts, media-paths.ts (extended), storage.ts (extended),
  card-profiles.ts, confirm-dialog.tsx, audience-fields.tsx
```

RLS and `can_view`/`page_items` stay the only visibility decision. Every read in this spec goes through `page_items` (never `content_items` directly for a story a viewer did not write) and every write goes through `create_content_item`, the owner only `content_items` delete (filtered by `owner_profile_id = acting`, the same pattern `deletePhoto` already uses) and `story_views` insert.

### Data flow: the Home_Story_Row (Requirement 8)

```mermaid
flowchart TD
  A["/home renders"] --> B[getActingContext]
  B --> C{flags.stories?}
  C -- off --> Z[Add_Story_Entry only]
  C -- on --> D[getMyRelationships: 1 query]
  D --> E["candidates = accepted connections + outgoing follows,\nnewest created_at first, deduped, capped at 20"]
  E --> F["Promise.all:\n page_items(acting, acting)  [own]\n page_items(candidate_i, acting) for i in candidates  [<= 20]"]
  F --> G["collect story ids from every isStoryActive row"]
  G --> H["story_views: 1 query, viewer_profile_id = acting,\nstory_id in (collected ids)"]
  H --> I["buildHomeStoryRow (pure): Add_Story_Entry, own ring (always Seen),\nthen owners with >=1 visible Active_Story,\nUnseen group (newest Active_Story first) before Seen group"]
  I --> J[render row of Links, prefetch false]
```

Query count per render, stated exactly (Requirement 8.9): **1** (`my_relationships`) **+ at most 21** (`page_items`: 1 for the Acting_Profile's own page, at most 20 for candidate owners) **+ 1** (`story_views`) **= at most 23 database round trips**, bounded regardless of how many connections or follows the Acting_Profile has. If reading any of these fails, the whole row falls back to the Add_Story_Entry only (Requirement 8.11), logging the error name or code.

```ts
// src/features/stories/queries.ts (server-only)
export type HomeCandidate = { ownerId: string; displayName: string; handle: string; dotColour: DotColour };
export async function getHomeStoryRowData(
  actingId: string,
): Promise<{ ok: true; own: PageRowsResult; candidates: Array<{ owner: HomeCandidate; rows: ViewAsRow[] }>; seenIds: Set<string> } | { ok: false }>;
```

### Data flow: the Story_Ring on `/[handle]` (Requirement 9)

No new query. `ProfilePage` already has `pageRows.rows` from `getPageRows(profile.id, viewerId, { prefetch })`. The ring is `buildRingState(pageRows.rows, viewerId, isOwnerOrManaged, now)` (pure), which:

- filters to `content_type === "story" && isStoryActive(row.expires_at, now)`;
- returns `"none"` if the filtered list is empty;
- returns `"seen"` always if the viewer is the Owner or a Managed_Owner_Profile (Requirement 9.4), with **no** `story_views` read;
- otherwise returns `"unseen"` or `"seen"` from one extra `story_views` read, **made only when the filtered list is non empty and the viewer is an onboarded non owner** (so a page with no story, or viewed signed out, or viewed by the owner, never reads `story_views` at all — Requirement 9.5).

```mermaid
sequenceDiagram
  participant P as /[handle] page.tsx
  participant Q as getPageRows (existing)
  participant R as buildRingState (pure)
  participant V as story_views (only if needed)
  P->>Q: getPageRows(profile.id, viewerId, {prefetch})
  Q-->>P: rows
  P->>R: buildRingState(rows, viewerId, isOwnerOrManaged, now)
  alt rows has an active story AND viewer is onboarded AND not owner/managed
    P->>V: select story_id from story_views where viewer_profile_id=viewerId and story_id in (ids)
    V-->>P: seen ids
    P->>R: decide unseen/seen
  end
  R-->>P: "none" | "unseen" | "seen"
```

### Data flow: the Story_Viewer at `/[handle]/stories?id=` (Requirements 11 to 21)

```mermaid
flowchart TD
  A[GET /amina/stories?id=...] --> B{flags.stories off?}
  B -- yes --> N1[Not_Available_State]
  B -- no --> C[getPublicProfile handle]
  C -- missing --> N1
  C --> D{isPrefetchRequest?}
  D -- yes --> E0[empty shell, no read, no sign, no record]
  D -- no --> E[getPageRows owner, viewerId]
  E --> F["active = rows.filter(content_type===story && isStoryActive)\n sorted created_at asc (oldest first)"]
  F --> G{active empty?}
  G -- yes --> N1
  G -- no --> H["resolve id: ?id= -> uuidSchema -> must be in active,\n else default = first unseen or oldest"]
  H -- no match --> N1
  H --> I[signPageMedia for the one shown row: story paths, shorter TTL]
  I --> J[storyLabelText(row, lang)]
  J --> K[render: header, time, label, text/photo, next/prev/close]
  K --> L["shouldRecordStoryView(viewer, owner, row, isPreview=false, isPrefetch)"]
  L -- records --> M["after(() => recordStoryView(client, viewerId, row.item_id))"]
  K --> O{viewer is Owner?}
  O -- yes --> P["getStoryViewers(row.item_id): story_views + getCardProfiles"]
  O -- no --> Q[no viewer count, no list]
```

## Components and Interfaces

### 1. Pure: `isStoryActive` and `now`

```ts
// src/features/stories/active.ts
/** `expiresAt` later than `now` is active; equal, null, missing or unparsable is not. */
export function isStoryActive(expiresAt: string | null | undefined, now: string): boolean {
  if (!expiresAt) return false;
  const exp = Date.parse(expiresAt);
  const n = Date.parse(now);
  if (Number.isNaN(exp) || Number.isNaN(n)) return false;
  return exp > n;
}
```

`now` is computed exactly once per request (`new Date().toISOString()`, same pattern `ProfileSections` already uses for the Update's time left) and threaded through every call in that request — the Home_Story_Row builder, the ring builder, the viewer's active filter and the Viewer_List — never recomputed mid-request, so two filters in the same render cannot disagree at a millisecond boundary.

### 2. Pure: schema and background

```ts
// src/features/stories/schema.ts
export const BACKGROUND_NAMES = ["paper", "ink", "dawn", "dusk", "moss", "clay"] as const; // from design-system.md tokens
export type BackgroundName = (typeof BACKGROUND_NAMES)[number];
const storyDetailsSchema = z
  .object({
    text: optional(cleanLine(280)),
    background: z.enum(BACKGROUND_NAMES).nullable().optional(),
  })
  .refine((v) => !!v.text || /* a file was attached, checked by the action */ true);
export const storySchema = withAudience({}); // audience shape reused from schema.ts
export const readStoryForm = (fd: FormData): unknown => ({
  text: fd.get("text"),
  background: fd.get("background"),
  audience: fd.get("audience"),
  circleIds: fd.getAll("circleIds"),
});
```

- `BACKGROUND_NAMES` is the fixed list (Requirement 1.6); each maps to one Tailwind class in `background.ts` (`paper -> bg-canvas text-text`, and so on), never an inline style (CSP). A stored background outside the list renders with the default class.
- Every pairing in `background.ts` is checked once by a unit test that reads the design system colour pairs and asserts a 4.5:1 ratio (Requirement 1.8), the same kind of check `initials-avatar.ts`'s per-dot text colour already uses informally; this makes it a real assertion.
- The database, not this schema, enforces "needs a photo or text" (`content_details_valid`); the action enforces the friendlier field level message before calling the database (Requirement 1.3, 1.4) by checking the parsed text and the presence of an uploaded file together, mirroring how `uploadPhoto` checks its file before calling the RPC.

### 3. Pure: the cap, the ring state and ordering

```ts
// src/features/stories/view-model.ts
export const MAX_ACTIVE_STORIES = 10; // shortcut: two simultaneous posts can both pass this check and the pair
                                       // can land at 11; upgrade to a database check (unique partial index or
                                       // trigger) if this is ever exploited or racing posts are observed.
export type RingState = "none" | "unseen" | "seen";
export function activeStoriesOf(rows: readonly ViewAsRow[], now: string): ViewAsRow[] {
  return rows.filter((r) => r.content_type === "story" && isStoryActive(r.expires_at, now));
}
export function buildRingState(args: {
  rows: readonly ViewAsRow[];
  now: string;
  isOwnerOrManaged: boolean;
  seenStoryIds?: ReadonlySet<string>; // omitted or ignored when isOwnerOrManaged
}): RingState {
  const active = activeStoriesOf(args.rows, args.now);
  if (active.length === 0) return "none";
  if (args.isOwnerOrManaged) return "seen";
  const unseen = active.some((r) => !(args.seenStoryIds ?? new Set()).has(r.item_id));
  return unseen ? "unseen" : "seen";
}
export type HomeEntry = {
  kind: "add" | "own" | "other";
  owner: HomeCandidate | null; // null for "add"
  ring: RingState;
  newestActiveAt: string | null; // for ordering within a group
};
/** Add_Story_Entry first, own ring next (if any), then others: unseen group before seen group,
 *  newest Active_Story first inside each group. No other ranking signal is ever used. */
export function buildHomeStoryRow(args: {
  own: { rows: ViewAsRow[] };
  others: Array<{ owner: HomeCandidate; rows: ViewAsRow[] }>;
  now: string;
  seenStoryIds: ReadonlySet<string>;
}): HomeEntry[];
```

### 4. Server: Home_Story_Row data

```ts
// src/features/stories/queries.ts
export async function getHomeStoryRowData(actingId: string): Promise<
  | { ok: true; own: ViewAsRow[]; others: Array<{ owner: HomeCandidate; rows: ViewAsRow[] }>; seenIds: Set<string> }
  | { ok: false }
>;
```

Implementation sketch: `getMyRelationships(actingId)` once; filter to `(type === "connection" && status === "accepted") || (type === "follow" && direction === "outgoing")`; dedupe by `other_profile_id`; sort by `created_at` desc; take the first 20 as `HomeCandidate[]` (carrying `displayName`, `handle`; `dotColour` comes from one extra `getCardProfiles` call reusing the existing helper, folded into the same `Promise.all`, so the stated cap of "at most 23 round trips" already includes it as part of the bounded, fixed-size work — see Risks for the exact accounting). `Promise.all([getPageRows(actingId, actingId), ...candidates.map((c) => getPageRows(c.ownerId, actingId))])`; collect every `item_id` of an `activeStoriesOf(...)` row across all of these; one `story_views` select filtered to those ids and `viewer_profile_id = actingId`. Any single failed call drops that owner from the row (not the whole row) **except** that a failed `my_relationships` or `story_views` call fails the whole Home_Story_Row to "Add_Story_Entry only" (Requirement 8.11), because without relationships there are no candidates at all, and without the seen set every ring would default to "unseen" and lie.

### 5. Server: the Story_Viewer's data

```ts
// src/features/stories/queries.ts
export async function getStoryViewerData(
  ownerId: string,
  viewerId: string | null,
  storyId: string | null, // from ?id=, already uuid-validated by the caller
  now: string,
  prefetch: boolean,
): Promise<{ ok: true; story: ViewAsRow; neighbours: { prevId: string | null; nextId: string | null } } | { ok: false }>;
```

Reads `getPageRows(ownerId, viewerId, { prefetch })` once, filters with `activeStoriesOf`, sorts by `created_at` ascending, then:

- if `prefetch` or the owner lookup failed or the active list is empty, returns `{ ok: false }` (the caller renders Not_Available_State, Requirement 13.1, 13.2);
- if `storyId` is given, finds it in the sorted list; if absent, returns `{ ok: false }` (Requirement 13.3);
- if `storyId` is omitted, picks the first story not in the caller-supplied seen set, or the first story if all are seen;
- computes `prevId`/`nextId` from the sorted list's neighbours (`null` at either end, meaning the control instead links to Close / back to the profile — Requirement 11.4).

### 6. Server: view recording and the owner's Viewer_List

```ts
// src/features/stories/record-decision.ts (pure)
export function shouldRecordStoryView(args: {
  viewer: { kind: "signed_out" } | { kind: "onboarded"; actingId: string; managedIds: readonly string[] };
  ownerId: string;
  isPreview: boolean;
  isPrefetch: boolean;
}): { viewerId: string } | null {
  if (args.isPreview || args.isPrefetch || args.viewer.kind !== "onboarded") return null;
  if (args.viewer.managedIds.includes(args.ownerId)) return null; // owner or any managed profile that owns it
  return { viewerId: args.viewer.actingId };
}
```

This is the one decision function for Requirement 19 and 20: it is never called for a ring render, a Home_Story_Row build or an error render, because those code paths never call it at all (not merely because it would return `null`) — the Silence_Test and a source scan (Requirement 20.8) check that only the Story_Viewer route imports `record-view.ts`.

```ts
// src/features/stories/record-view.ts (server only, mirrors decision 030)
export async function recordStoryView(supabase: Client, viewerId: string, storyId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from("story_views")
      .upsert({ story_id: storyId, viewer_profile_id: viewerId }, { onConflict: "story_id,viewer_profile_id", ignoreDuplicates: true });
    if (error) console.error("stories.record_view", error.code ?? "unknown"); // dropped permanently, no retry (19.5)
  } catch (e) {
    console.error("stories.record_view", e instanceof Error ? e.name : "unknown");
  }
}
```

Called only as `after(() => recordStoryView(supabase, rec.viewerId, story.item_id))` from the Story_Viewer page, with the client created during render exactly as decision 030 does — never from the ring, never from `/home`, never from the Preview.

```ts
// src/features/stories/queries.ts
export async function getStoryViewers(storyId: string): Promise<{ count: number; viewers: CardProfile[] } | null>;
```

Reads `story_views` filtered to `story_id = storyId` (RLS already restricts this to a caller who acts as the viewer or the story's owner — the page only ever calls this when the Acting_Profile is the owner, as a second, belt and braces gate) then `getCardProfiles(viewerIds)`. A missing card (Requirement 21.5) renders the translated neutral name through the existing `t("notifications.neutralName" style key)` pattern already used for a deleted actor's row. On any failure, returns `null` and the Story_Viewer renders the story with no count and no list (Requirement 21.6), logging the code.

### 7. Server actions: post and delete

```ts
// src/features/stories/actions.ts ("use server")
export async function createStory(fd: FormData): Promise<ContentActionResult>;
export async function deleteStory(input: { id: string }): Promise<ContentActionResult>;
```

`createStory`, in order (the same shape as `uploadPhoto`/`saveUpdate` in `src/features/content/actions.ts`, reusing every helper from there):

1. `flags.stories` off → `generic()` immediately, no read, no write (Requirement 4.6, 28.2).
2. Parse the form against `storySchema`; a missing text **and** missing file fails with `content.error.invalid` translated as "add a photo or a line of text" (Requirement 1.3); an out of range length or a background outside `BACKGROUND_NAMES` fails the same way (Requirement 1.4, 1.6); `audience === "circles"` with no `circleIds` fails `content.error.circlesRequired` (Requirement 2.4), reusing the existing Error_Map row.
3. `getActingContext()`; `acting = ctx.acting.profileId`.
4. Count: `getPageRows(acting, acting)` once, filter `activeStoriesOf`, and if `length >= MAX_ACTIVE_STORIES` return a translated `content.error.storyLimit` message **before** touching the file (Requirement 1.10).
5. If a file is present: `sniffImage`, `processImage({ maxEdge: targetEdge("story") })` (now `2048`, same as gallery), upload to `private-media` at `newObjectName(acting, "story")`.
6. `supabase.rpc("create_content_item", { p_owner: acting, p_type: "story", p_details: { ...(text && { text }), ...(path && { image_path: path }), ...(background && { background }) }, p_audience, ...(circles && { p_circle_ids: circleIds }) })`.
7. On a database error, remove the just uploaded file (if any) and map the error (`fail("stories.create", error)`), reusing `CONTENT_OVERRIDES` (`acting.not_allowed`, `content.circles_required`, `audience.circle_not_owned`, `23514 content_items_details_valid` → `content.error.invalid`).
8. On success: `removeUnreferenced(supabase, acting, "story")`, `revalidatePath("/", "layout")` (so the Home_Story_Row and profile page refresh), redirect to `/home`.

`deleteStory` mirrors `deletePhoto` exactly: `getMyStoryForEdit(id, acting)` (one new tiny read in `queries.ts`, the only file in this feature allowed to name `content_items` directly, same rule as `features/content/queries.ts`) gives the same `content.error.gone` for a missing id, a bad uuid and a story owned by someone else (Requirement 5.2); then `.delete().eq("id", id).eq("owner_profile_id", acting).eq("content_type", "story")`; on success, remove the image file (best effort, logged by name only on failure, Requirement 5.3) and `removeUnreferenced`. The delete control sits inline in the Story_Viewer, behind `ConfirmDialog`, shown only when the Acting_Profile is the story's owner; the server action re-checks ownership regardless (Requirement 5.5). `story_views` rows for a deleted story are removed automatically by the existing cascade (Requirement 5.4, already true today, nothing to build).

Changing the audience after posting (Requirement 6) is designed only to this depth: it would call `set_item_audience` as the Acting_Profile and read the current audience through `item_audience`, exactly like `updatePhoto` already does. It is cut first (Requirement 35), so no route or form is built for it in this pass.

### 8. Signing: shorter lifetime for story files

```ts
// src/features/content/storage.ts
const SIGNED_URL_SECONDS = { default: 300, story: 120 } as const; // Requirement 18.6, "a shorter lifetime ... when
                                                                    // that needs no new code beyond a parameter"
export async function signUrls(supabase: Client, paths: string[], seconds = SIGNED_URL_SECONDS.default): Promise<Map<string, string | null>>;
export async function signRowMedia(supabase: Client, rows: readonly ViewAsRow[]): Promise<Map<string, string | null>> {
  const [storyRows, otherRows] = partition(rows, (r) => r.content_type === "story");
  const [storyUrls, otherUrls] = await Promise.all([
    signUrls(supabase, pathsToSign(storyRows), SIGNED_URL_SECONDS.story),
    signUrls(supabase, pathsToSign(otherRows), SIGNED_URL_SECONDS.default),
  ]);
  return mergeByItemId([storyRows, otherRows], [storyUrls, otherUrls]); // same byItem mapping as today
}
```

`pathsToSign` itself gains one more allowed `content_type` (`"story"`), with the same "three part path, middle segment equals the row's kind" check it already does for gallery and status. `createSignedUrls` is called twice at most per render (once per duration), still through the request's own session client, never the admin client, and still only for rows already returned by `page_items`/`view_as` for that viewer (Requirement 18.2, 18.3). A Prefetch_Request still signs nothing, because `getPageRows(..., { prefetch: true })` already returns an empty row array before any of this runs (Requirement 18.4). The upload's `cacheControl` stays `"60"`, so the full access window for a story file is **120 + 60 = about 3 minutes**, shorter than the roughly 6 minutes for gallery/status (decision 026), recorded in `docs/SECURITY.md` (Requirement 18.6).

### 9. The `story` renderer and the Story_Viewer card

```tsx
// src/features/stories/story-card.tsx — the SectionRenderer, used by SectionList on the profile body
export function StoryCard({ row, lang, imageUrl }: RendererProps) {
  const label = storyLabelText(row, lang);
  const text = typeof row.details === "object" && row.details && "text" in row.details ? String((row.details as Record<string, unknown>).text ?? "") : "";
  return (
    <article className={backgroundClassOf((row.details as Record<string, unknown> | null)?.background)}>
      {label && <p className="text-sm">{label}</p>}
      {imageUrl && <img src={imageUrl} alt={t("story.photoAlt", lang)} loading="lazy" decoding="async" />}
      {text && <p>{text}</p>}
    </article>
  );
}
```

```ts
// src/features/view-as/registry.ts — one line added
story: ({ row, lang, imageUrl }) => createElement(StoryCard, { row, lang, authorName: null, subjectName: null, imageUrl }),
```

`StoryCard` reads only the allow listed `details` keys (`text`, `image_path` indirectly through `imageUrl`, `background`), never `dangerouslySetInnerHTML` (Requirement 14), and makes no request and no database read (Requirement 23.3), so it is safe to use unchanged inside `/view-as` (through the same `RENDERERS` map) and inside the Story_Viewer's single-story view (reused directly, with the viewer's extra chrome — avatar, relative time, next/prev/close — wrapped around it).

### 10. The Story_Composer

`src/app/(app)/home/story/page.tsx`: a small form page (text `<textarea maxLength={280}>` with a live character count, a file input reusing `UploadForm`'s pattern with `kind="story"`, a `<select name="background">` of `BACKGROUND_NAMES` rendered as swatches, `AudienceFields`). Submits to `createStory`. No separate confirmation step. The `<form>` disables its submit button while pending (existing `UploadForm` behaviour, Requirement 1.9).

### 11. The Home_Story_Row and the ring markup

`src/features/stories/home-row.tsx` (server component, receives the already built `HomeEntry[]`): a horizontally scrollable `<ul>` of `<li><Link prefetch={false} href={...} className="min-h-11 ...">`. The Add_Story_Entry links to `/home/story`; an owner entry links to `/<handle>/stories`. Ring state renders through `story-ring.tsx`, a small shared presentational component used both here and in `ProfileHeader`:

```tsx
// src/features/stories/story-ring.tsx
export function StoryRing({ state, lang, children }: { state: RingState; lang: Lang; children: ReactNode }) {
  if (state === "none") return <>{children}</>;
  const cls = state === "unseen" ? "ring-2 ring-brand-blue ring-offset-2" : "ring-1 ring-border-input";
  return (
    <span className={cls} role="img" aria-label={t(state === "unseen" ? "story.ring.unseen" : "story.ring.seen", lang)}>
      {children}
    </span>
  );
}
```

The two states differ in ring **width** (2px vs 1px) as well as colour, satisfying Requirement 10.4 with a difference a colour blind user can also perceive, and each carries its own `aria-label` from `t()`.

### 12. Routing, caching and the service worker

```ts
// src/proxy.ts — two additions
export function isStoryViewerPath(pathname: string): boolean {
  return /^\/[a-z][a-z0-9_]{2,29}\/stories(\/.*)?$/i.test(pathname);
}
// in proxy(): the sign-in gate and the no-store list both also check isStoryViewerPath(pathname)
```

`isAppRoute` needs no change: `/home/story` is already covered by the existing `"/home"` entry (Fact 20). Only `/[handle]/stories` needs the new matcher, used for both the sign-in redirect (Requirement 25.3) and `private, no-store` (Requirement 25.1).

```ts
// src/lib/pwa/network-only.ts — one more check inside isNetworkOnly, self contained
const STORY_VIEWER_RE = /^\/[a-z][a-z0-9_]{2,29}\/stories(\/.*)?$/i;
// return NETWORK_ONLY_PREFIXES.some(...) || STORY_VIEWER_RE.test(pathname);
```

```ts
// src/app/robots.ts — one more disallow entry
disallow: [..., "/*/stories"],
```

`/home/story` needs no `robots.ts` change either (the plain `"/home"` entry already blocks it, Fact 20). The Story_Viewer page sets `metadata = { robots: { index: false, follow: false } }` directly (same as `/[handle]` and `/view-as`), and the composer page does too for consistency even though `/home` already carries no sitemap entry.

```ts
// src/lib/supabase/reserved-handles.test.ts
// no change needed (Fact 19): `home` is already reserved and `story` is nested, never visited as a route name.
```

No entry in `reserved_handles` and no migration for either route (Requirement 30.1 holds).

### 13. The Stories_Flag

`flags.stories` stays `false` until Requirement 28.4's checks pass. Every entry point checks it: the Home_Story_Row builder returns `[]` immediately when off (no queries run at all, not just an empty render); `ProfileHeader` skips `buildRingState` when off; the Story_Viewer and Composer routes render `Not_Available_State` / redirect to `/home` respectively when off, before any read; `createStory`/`deleteStory` return the generic refusal with no read or write when off. `flags.test.ts` is updated only in the task that turns the flag on, per Requirement 28.3.

### 14. The Privacy page line

`src/features/legal/legal-page.tsx`'s `SECTIONS.privacy` gains one more key, `"storyViews"`, inserted after `"visibility"` (profile views) so the two "who can see your activity" lines sit together:

```ts
SECTIONS.privacy = ["data", "visibility", "storyViews", "partners", "location", "rights", "cookies"];
```

```
"legal.privacy.storyViewsHeading": "Who sees your story views"
"legal.privacy.storyViewsBody": "If you watch someone's story, the owner of that story can see your name in their list of viewers."
```

`site.legal.privacyVersion` moves from `"2026-12-03"` to `"2026-12-04"` (Requirement 22.2), which makes every existing user re-accept once, exactly as spec 07's profile view line did not do (Conflict 6 of spec 07) but this one does, because Requirement 22.2 explicitly requires the bump this time.

## Data Models

No new table, no new column, no new enum value. The view models this spec adds are all derived in TypeScript from existing rows:

```ts
export type StoryDetails = { text?: string; image_path?: string; background?: string }; // details jsonb, allow-listed read
export type HomeCandidate = { ownerId: string; displayName: string; handle: string; dotColour: DotColour };
export type HomeEntry = { kind: "add" | "own" | "other"; owner: HomeCandidate | null; ring: RingState; newestActiveAt: string | null };
export type StoryViewerModel = {
  row: ViewAsRow;
  label: string | null;      // storyLabelText(row, lang)
  imageUrl: string | null;   // signed, shorter TTL
  prevId: string | null;
  nextId: string | null;
  isOwner: boolean;
  viewers: { count: number; names: CardProfile[] } | null; // owner only, null = failed/omitted
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework above classified most of this spec's testable acceptance criteria as properties, because the core logic is pure (expiry, visibility filtering over already fetched rows, the view recording decision, the audience-circle/background/length validation, and the 10-story cap boundary) and each has a genuine "for all" statement over a large input space. Route coverage, caching headers and string parity stay example based, matching the rest of the codebase (Requirement 31.6, 32.4).

### Property 1: Expiry boundary

For any `expiresAt` and `now` values, `isStoryActive(expiresAt, now)` returns `true` if and only if `expiresAt` is a valid timestamp strictly later than `now`; it returns `false` for a `null`, missing or unparsable `expiresAt`, and for `expiresAt` earlier than or equal to `now`.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.6**

### Property 2: Active filtering is uniform everywhere

For any list of `page_items`/`view_as` rows (including rows owned by the viewer, with arbitrary `expires_at` values, some before and some after a given `now`), every surface that builds a view model from that list (the ring, the Home_Story_Row, the Story_Viewer's active list, the Viewer_List gate) includes exactly the rows for which `isStoryActive(row.expires_at, now)` is true, and no others — whether or not the viewer is the row's owner.

**Validates: Requirements 7.5, 17.1, 17.2**

### Property 3: Acting as one profile never shows another managed profile's story

For any two profiles A and B managed by the same login, and for any set of stories visible only to B (B is the owner, or B's `page_items` call as viewer returns a row that A's `page_items` call as viewer does not), the app, when acting as A, never renders a ring, a Home_Story_Row entry, or a Story_Viewer result for a story that A's own `page_items(owner, A)` call did not return.

**Validates: Requirements 9.2, 16.1, 16.2, 16.3**

### Property 4: No hint for a story the viewer may not see

For any profile and any viewer, if the row set `page_items` returns for that viewer and owner contains no active story, the rendered profile header, avatar and Home_Story_Row entry for that owner are identical (same markup, same response shape) to the rendering for an owner with no story at all — no ring, count, placeholder or empty slot ever appears only because an invisible story exists.

**Validates: Requirements 10.1, 10.2, 10.3**

### Property 5: The view recording decision is exact

For any combination of viewer kind (signed out, onboarded), whether the owner id is in the viewer's managed id list, whether the request is a Preview, and whether the request is a Prefetch_Request, `shouldRecordStoryView` returns a non null result if and only if the viewer is onboarded, the owner id is not in the managed id list, the request is not a Preview, and the request is not a Prefetch_Request; and whenever it returns a result, the returned `viewerId` equals the Acting_Profile's id, never the owner's id or any other managed profile's id.

**Validates: Requirements 19.1, 19.2, 20.1, 20.2, 20.3, 20.4, 20.7**

### Property 6: The Viewer_List is owner only

For any pair of profiles (owner, viewer) and any non empty list of recorded views on the owner's story, the Story_Viewer renders the viewer count and the Viewer_List if and only if `viewer` equals `owner`; for every other viewer, no count and no list is rendered, regardless of how many views exist or who made them.

**Validates: Requirements 21.1, 21.2**

### Property 7: The preview shows exactly what `view_as` returned, filtered by activity

For any set of rows `view_as` returns for a simulated viewer and any `now`, the Preview's story section shows a story if and only if that story's row is present in the `view_as` result **and** `isStoryActive` is true for it at `now` — never a row absent from the result, and never an expired row present in it.

**Validates: Requirements 24.1, 24.2, 24.6**

### Property 8: Story detail validation matches the fixed rules

For any candidate story submission (arbitrary presence/absence of text and photo, arbitrary text length including empty and whitespace-only after trim, arbitrary background string, arbitrary audience and circle id list), `storySchema`/the composer's field checks accept it if and only if: at least one of text or photo is present; any given text has between 1 and 280 code points after trimming; any given background is one of `BACKGROUND_NAMES`; and an audience of `circles` carries at least one circle id.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6, 2.4**

### Property 9: The active-story cap is a hard boundary at 10

For any existing count N (0 through 15) of the Acting_Profile's own `isStoryActive` rows at the moment of posting, a new story is refused with the translated cap message if and only if N is 10 or more, and accepted (subject to Property 8) if N is below 10.

**Validates: Requirements 1.10**

### Reflection on the properties above

Properties 1 and 2 could be merged (2 is really "apply Property 1 at every call site"), but they are kept separate because Property 1 is a unit-level boundary property on the function itself (cheap, exhaustive at the millisecond boundary) and Property 2 is an integration-level property over every surface's wiring (it catches a surface that forgot to call `isStoryActive` at all, which Property 1 alone cannot). Properties 3 and 4 are also related (both are "nothing leaks across a boundary") but test different boundaries — 3 is across managed profiles of the same login, 4 is across arbitrary viewer/owner pairs for the same profile — and both map to distinct, named requirements, so both are kept. Properties 5 and 20.5/20.6 (no record for an error render, the ring, or the Home_Story_Row build) are **not** restated as a property because those call sites never invoke the decision function at all (enforced by the Silence_Test as a source scan, Requirement 20.8), which a runtime property test cannot observe; they are covered by the Silence_Test instead, not duplicated here.

## Error Handling

| Situation | Behaviour |
|---|---|
| `flags.stories` is `false` | No read, no write, anywhere in this feature; routes show `Not_Available_State` or redirect; actions return the generic refusal. |
| Signed out request to `/[handle]/stories` or `/home/story` | Redirect to `/sign-in?next=...`, `private, no-store`. |
| `/[handle]/stories` with no active stories, a bad `?id=`, an `id` not in the active list, or an unknown handle | The same `Not_Available_State`: same status, same markup, no reason given. |
| `page_items` fails for the Story_Viewer or the ring | `Not_Available_State` for the viewer; the ring and profile page show as if there were no story (same as an empty row set), logged by code. |
| `story_views` insert fails | The story still shows; the view is dropped permanently, no retry, logged by name or code. |
| `story_views` select fails (seen state, or the owner's Viewer_List) | Seen state defaults to "unseen" is **not** used (that would overclaim a count); instead the ring/row read failure for seen state is treated the same as "no story_views read happened," which only ever gates ring colour, never visibility, so the ring falls back to `"unseen"` style only for that one render, logged by code. The Viewer_List failure drops the count and list entirely (Requirement 21.6), logged by code. |
| Composer: no text and no photo, text too long, bad background, circles with no circle chosen | Translated field message, nothing written, nothing uploaded. |
| Composer: 10th active story already exists | Translated cap message, nothing written, nothing uploaded (checked before any upload). |
| Composer: bad file type or over the size limit | Translated image error, nothing stored. |
| Composer: database write fails after a file was uploaded | The file is removed; failure is logged by name only; the translated generic message is shown. |
| Delete: bad id, missing story, or owned by another profile | The same translated "gone" message in all three cases, nothing changes. |
| Delete: file removal fails after the row is gone | Reported to the user as deleted anyway; the file is left for `removeUnreferenced`; logged by name only. |
| A signed URL cannot be made for the shown story's photo | A neutral placeholder renders instead of the photo; logged by name only. |
| A Prefetch_Request reaches any Story_Route | No read, no sign, no record; an empty/minimal response. |
| Viewer card lookup fails for the owner's Viewer_List | Each unresolved viewer shows a translated neutral name; the list still renders for the ones that resolved. |

Logging, everywhere in this feature: only the scope and the error code (`logDbError`) or `error.name` (`console.error(..., e.name)`), exactly like every other feature's rule. Never `error.message`, a handle, a display name, a circle name or a story id combined with a name.

## Testing Strategy

Property-based testing applies here because the core of this spec (expiry, visibility filtering, the view recording decision, detail validation, the cap boundary) is pure functions with a large, meaningfully varying input space — unlike spec 07, which was closed-set view models and thin database calls. Both approaches are used:

- **Unit tests (Vitest):** every pure function above, plus the database call wrappers with a recording fake of the Supabase client (the same pattern `queries.test.ts`/`actions.test.ts` already use in `features/notifications` and `features/content`), covering bad ids, a wrong owner, no circles chosen, a bad file, and cleanup on failure for `createStory`/`deleteStory` (Requirement 32.1). `background.test.ts` asserts the contrast ratio for every `BACKGROUND_NAMES` entry (Requirement 1.8). `story-ring.test.tsx` and `home-row.test.tsx` check the two ring states render different class names and labels, and that `prefetch={false}` is present on every link (markup tests, same pattern as `viewer-picker.tsx`'s tests).
- **Property tests (Vitest + fast-check, `tests/property/` is **not** used here because none of these properties touch a migration, policy, `can_view` or RLS — per Requirement 32.6 that is reserved for migration-touching work. Instead, these are unit-project property tests, colocated next to the pure functions, same convention as `src/features/view-as/*.test.ts` already uses for its own fast-check style generators where helpful):** Properties 1, 2, 5, 8 and 9 above are implemented as `fc.assert(fc.property(...))` with at least 100 runs, each tagged with a comment `// Feature: 08-stories, Property N: <text>`. Properties 3, 4, 6 and 7 are implemented the same way but generating small synthetic row sets and viewer/owner id pairs rather than talking to the database (the database side of "profile A never sees profile B's story" and "the preview shows exactly `view_as`'s rows" is additionally covered once by the pgTAP files below, which already have fixtures for exactly this).
- **pgTAP:** no new file, because there is no migration. Run `07_content_can_view`, `10_story_labels`, `11_view_as` and `15_storage` (in groups per `AGENTS.md`) and report their results; these already fully cover the database side of Property 3 and Property 7 (the `11_view_as.test.sql` fixtures already include circle, connection, public, and all-followers stories and assert the simulated viewer's label, and `15_storage.test.sql` already proves a story file is readable only through a referencing item the caller can see).
- **The Silence_Test** (`src/features/stories/silence.test.ts`, same shape as `features/content/silence.test.ts` and `features/notifications/silence.test.ts`): no `circles`, `circle_members` or `item_circles` read; no admin client import; `story_views` read only in `record-view.ts`, the ring's seen-state query and `getStoryViewers`; `createSignedUrl`/`createSignedUrls` only through `storage.ts`; no `<Link` without `prefetch={false}`; no `console.error` argument containing a value other than a name/code; `record-view.ts` imported only by the Story_Viewer route (Requirement 20.8, 31.1 to 31.5).
- **A dedicated test for Requirement 16.2/Property 3**, built the same way spec 02's and spec 05's privacy properties were: two managed profiles under one fake login, a story visible to only one of them, asserting that acting as the other never shows it, in the Home_Story_Row, the ring and the Story_Viewer's active list.
- **Playwright (360 px and 1440 px):** signed out checks on `/[handle]/stories` (redirects to sign in, `no-store`, not in the service worker cache — same style as `tests/e2e/notifications.spec.ts`) and on `/home/story`; `robots.txt` contains `Disallow: /*/stories`; the ring on a public profile with a public Active_Story is visible signed out, and the ring's absence for a non-public story is checked by comparing the rendered page byte-for-byte against the same profile with no story (Property 4, enforced once at the E2E layer too). A signed in flow (Amina posts to her family circle with the label on; Wanjiru sees the ring and the label "Fam"; Brian, outside the circle, sees neither) runs only if a seeded demo login that exposes no secret exists; otherwise the skip and the reason are recorded, exactly as specs 02 to 07 do.
- **Commands:** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, the pgTAP files named above, and the advisors once at the end; only the checks for what changed after each task (Requirement 32.10). Anything beyond the Baseline_Advisors in `docs/SECURITY.md` is a finding unless planned here (none is).

## Dominic_Steps

1. **Seed review.** To see Amina's, Kahawa Corner's and Zawadi's stories by eye once the flag is on:
   1. Run `npm run seed` locally against your own `.env.local` if you have not recently (refreshes `created_at`/`expires_at` so the stories are active and Zawadi's is expired).
   2. Sign in as Amina. Open `/home`: you should see the Add_Story_Entry and your own ring (Seen state, since it is your own).
   3. Sign in as Wanjiru (a member of Amina's family circle, if the seed places her there — otherwise pick whichever seeded person the seed's circle membership names). Open `/home`: Amina's ring should show Unseen. Open `/amina/stories`. You should see the label "Fam" (or whatever the seed's family circle's member label is) under Amina's story.
   4. Sign in as a connection of Amina's who is **not** in the family circle. Amina's ring should not appear at all on `/home` or on `/amina`.
   5. As a signed out visitor, open `/amina`: no ring, because the family story is not public.
   6. Sign in as Amina again and open `/amina/stories`: you should see Wanjiru's name in the viewer list, and not the uninvolved connection's.
   7. The developer does **not** run the seed against `pavio-prod` or any hosted project without your separate approval; this review happens on your own local Supabase stack from `.env.local`.
2. **Turn the flag on.** The developer turns `flags.stories` to `true` only after the posting, viewing and privacy tests in this design all pass (Requirement 28.4), and asks you to confirm before it ships to the pull request.
3. **Approve the Privacy version bump.** `site.legal.privacyVersion` moves to `"2026-12-04"` (Requirement 22.2), which makes every existing user re-accept once. Confirm this is acceptable before merge (it already happened once in spec 07 for the profile-view line, so this is the second time).
4. **Review the Swahili strings** listed in the pull request (the new `story.*` and `legal.privacy.storyViews*` keys) before merge.
5. **Merge** only after the privacy, security and design reviewers' Critical and High findings are fixed. Only Dominic merges, after Spec 07 is already merged into `main` (Requirement 34.6).

## Decisions to record

Highest existing is `033-repeat-notifications.md`, so the next numbers are:

- **034 One story per Story_Viewer request, by id, not index:** why the overlay is a server rendered, no-JS-required page showing one story per request with Next/Previous/Close as plain links, a progressive keyboard enhancement, and `?id=` rather than a numeric index (Conflict 1, 2; Requirements 11, 13).
- **035 The Home_Story_Row without a migration, capped at 20 owners:** the exact query shape and count (1 relationships read, at most 21 `page_items` calls, 1 `story_views` read), the N+1 shortcut it accepts, and the migration-based alternative (path (b)) it declines until the cap is proven too small (Requirement 8, open question 3).
- **036 Shorter signed URL lifetime for story files:** 120 seconds instead of 300, as a parameter only, and the resulting roughly 3 minute access window versus gallery and status's roughly 6 minutes (Requirement 18.6, decision 026 extended).
- **037 The 10 active story cap is an app rule with a stated race, not a database constraint:** why it is checked in the Story_Action rather than with a trigger or a partial unique index, and the exact shortcut (two simultaneous posts can both pass and land at 11) (Requirement 1.10, open question 5).
- **038 Stories keep the Generic_Card pattern's extension point, not a new mechanism:** registering `story` in `RENDERERS` is the entire change needed for the profile page body and the Preview to show the same card (Requirement 23), consistent with decision 011's "adding a renderer is three steps."

## Cut list (first to last, if time runs short)

1. Automatic advance and progress bars (never built in this pass; nothing to remove).
2. Changing the audience after posting (Requirement 6; designed to the depth in Components §7 only, no route or form built).
3. The Viewer_List (Requirement 21; `getStoryViewers` and its UI are the only things cut here — `shouldRecordStoryView`/`recordStoryView` are **not** cut, so views keep being recorded even if the list is dropped).
4. The Home_Story_Row (Requirement 8; the Story_Ring on `/[handle]` stays, since it costs no extra query, Fact 12).

Never cut: the audience checks (Requirements 2, 10, 16), expiry filtering (Requirements 7, 17), the labels (Requirement 12), View as (Requirements 23, 24), or the reviews (Requirement 34).

## Risks and open points

1. **The Home_Story_Row's query count is a real cost, not a display-time filter.** Each of the up to 20 `page_items` calls returns the candidate owner's *entire* page (their writing, gallery, status, Top 8 and received vouches too), because no function narrower than `page_items` exists without a migration. At hackathon scale (a handful of seeded connections) this is invisible; at real scale it is the strongest argument for building the path (b) function from the brief, which this design explicitly declines to add without Dominic's separate approval (Requirement 33.1).
2. **`dotColour` for `HomeCandidate`.** Fact 13's `my_relationships` return type does not carry `dot_colour`; Components §4 folds one more `getCardProfiles` call into the same `Promise.all` to get it, which is additional round trips beyond the "23" headline figure stated for the page_items/story_views work specifically; the design states the `page_items`/`story_views`-only figure precisely (23) and calls out this one additional, already-batched `getCardProfiles` call separately here rather than quietly inflating the headline number.
3. **A signed URL for a story photo still outlives a same-second removal from a circle by up to about 3 minutes** (Risk shared with gallery/status at about 6 minutes, decision 026), accepted the same way.
4. **The 10-story cap race (open question 5) is a stated, accepted shortcut**, not a bug to fix in this pass; upgrading it to a database-level guarantee needs a migration and is explicitly left for a future spec if it ever matters.
5. **No retention job for expired story files.** An expired story's row is filtered everywhere by `isStoryActive`, but its `private-media` file is deleted only when the owner deletes the story or `removeUnreferenced` next runs for that owner's `story` folder (which only happens on that owner's own next content action). A story nobody ever posts again after it expires can leave its file in storage indefinitely. Recorded in `docs/future-features.md` (Requirement 34.1), same open item `docs/LEGAL.md` already tracks for other content types.
6. **The Story_Viewer's `?id=` default (first unseen, else oldest) is a product choice, not stated verbatim in requirements.md.** It satisfies Requirement 11.1 ("oldest first") for the case with no `id` given, while still letting the ring or a future deep link jump straight to one story by id. Flagged here in case Dominic prefers "always start at the oldest" with no unseen-skipping.
