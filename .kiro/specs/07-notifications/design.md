# Design Document

## Overview

Spec 07 adds the Notifications_Screen, the read state, the unread Count_Badge in the shell, and the call that records a profile view. The Database side already exists (Spec 00). This spec adds no migration, no new notification type, no secret key use, no realtime, no polling and no email or push.

It adds:

- the route `/notifications` in `(app)`, with a `loading.tsx`;
- the pure Notification_View_Model, the Cursor helpers and the formatting helpers, in `src/features/notifications/`;
- the notification queries (list, Unread_Count) and two Server_Actions (mark all read, open one item);
- the Profile_View_Recorder, called from `src/app/(public)/[handle]/page.tsx` through `after()`;
- the shell change: a real `nav.notifications` link in the main row with the Count_Badge;
- one Privacy page section, strings in English and Swahili, and the caching and route entries;
- the Silence_Test for the new code and the example based tests.

The Database stays the only place that decides who sees what. The App filters by the Acting_Profile on top of RLS, shows only what a notification already holds, and writes only `read_at`.

Design choices are summarised below and recorded as ADRs 029 to 033 (see "Decisions to record").

## Facts verified in the repository

Checked against the migrations and code on `main` (branch `spec/07-notifications` is created in task 1). These add to or correct the requirements' fact list.

1. **Columns (do not guess).** `notifications`: `id`, `recipient_profile_id`, `type`, `actor_profile_id`, `reference_id`, `data`, `read_at`, `created_at` (migration `20261125215855_create_notifications.sql`). `types.ts` already contains the table and the six value enum `notification_type`. The list query selects `id, type, actor_profile_id, data, read_at, created_at` and never `reference_id`.
2. **`actor_profile_id` cascades on delete.** When the Actor is deleted, the notification is deleted with it. A "deleted Actor" therefore never leaves a row. The neutral row (Requirement 2.7) is for a row whose actor fields are missing or unusable, or whose current profile read failed and whose snapshot is empty.
3. **`data` for every type.** `private.notify` merges `actor_handle`, `actor_display_name`, `actor_type` (null values stripped) into `p_extra`. Relationship, vouch and view notifications pass `null` extra. The weekly row has no actor and `data = {count, week_start, week_end}`. `week_start` and `week_end` are SQL `date` values, so they arrive as `"YYYY-MM-DD"` strings and `count` as a JSON number.
4. **The list index** is `(recipient_profile_id, created_at desc)`. There is no index on `read_at`. The Unread_Count query is bounded with `limit 10` (see section 6), so it stays cheap without a migration.
5. **`CardProfile`** (`src/features/profiles/card-profiles.ts`) is `{ id, handle, displayName, dotColour }`. It has **no profile type**. A failed read logs the code and returns an empty map.
6. **`mapDbError`** has no row for `profile_view.own_page`, so unmapped it returns `generic`. The recorder does not use `mapDbError` for views (see section 7).
7. **The profile page already has what the recorder needs.** `isPrefetchRequest(await headers())` is computed, and `viewer` is `{ kind: "onboarded", actingId, actingType, managedIds }` for an Onboarded_User, built from `getActingContext()`. `notFound()` is called before any of it for a bad or missing handle. `after` is exported by `next/server` in Next 16.4.6.
8. **`after()` in a Server Component cannot read `cookies()` or `headers()` inside its callback** (Next.js docs, `after` reference, "In Server Components"). `createClient()` in `src/lib/supabase/server.ts` reads `cookies()` once when the client is created and keeps the store, and its `setAll` already swallows write errors. The client is therefore created during render and handed to the `after` callback. Nothing inside the callback calls a request API.
9. **`proxy.ts` does not run for prefetch requests** (its matcher excludes `next-router-prefetch` and `purpose: prefetch`). `APP_ROUTES` in `proxy.ts` gives the signed out redirect to `/sign-in?next=...` and `Cache-Control: private, no-store`. A new `(app)` route must be added there by hand.
10. **`network-only.ts`** matches `pathname === p || pathname.startsWith(p + "/")`, so a plain `/notifications` entry is safe. **`robots.ts`** uses the plain prefix style for older routes (`"/connections"`) and the three form style for newer ones (`"/search$"`, `"/search?"`, `"/search/"`). The plain prefix would also block a handle that starts with the word, so the three form style is used.
11. **`notifications` is already a reserved handle**, inserted in `20261125195133_create_lookup_tables.sql` line 43, and it is in the word list at `supabase/tests/01_schema.test.sql` line 76. `reserved-handles.test.ts` reads migrations and the `src/app` tree, so the new folder `src/app/(app)/notifications` is covered with no migration and no test edit. Confirmed, not assumed.
12. **Repeat notifications** are described in "Repeat notification finding" below, from `20261125221237_create_relationships.sql` (`relationships_guard_insert`, `relationships_after_insert`, `remove_relationship`).
13. **The vouches page** takes `?tab=written|received`, so the vouch link is `/vouches?tab=received`.
14. **Existing helpers reused:** `InitialsAvatar` (`src/components/initials-avatar.tsx`, decorative, needs a name and a dot colour), `uuidSchema` (`src/lib/validation.ts`), `logDbError`, `getActingContext`, `getCardProfiles`, `isPrefetchRequest` (`src/features/search/decision.ts`), `getMyRelationships` and `respond` (only if inline answers are kept), `getInterfaceLanguage`, `t`.
15. **Date formatting precedent.** `formatCardDate` in `src/features/view-as/excerpt.ts` uses `Intl.DateTimeFormat` with `timeZone: "Africa/Nairobi"` and `sw-KE` or `en-GB`. The notifications feature has its own small formatter instead of importing from the view-as folder, which the View as Silence_Test scans.
16. **The seed** (`supabase/seed/seed.ts`) counts `castNotifications` but this design did not read which types the seed produces. Task 14 reads the seed (read only) and reports.

## Conflicts found

No conflict blocks the design. Each item below is a difference between the requirements and the repository, with what this design does.

1. **Requirement 2.5 says the current profile type comes from the same source as `getCardProfiles`.** `CardProfile` has no type. The design takes handle and display name from the current card, and the type from the snapshot `actor_type` when present. Type is used only to choose an avatar fallback, never in a sentence (see section 3). `getCardProfiles` is not changed.
2. **Requirement 11.2 and 16.1 forbid reading `vouches` and similar tables, and the vouch link text contains the word.** The Silence_Test therefore matches `.from("<table>")` calls and a closed list of table and RPC names, not the bare word `vouches` (see section 13).
3. **Requirement 5.9 says a failed Mark_Read_Action shows an error.** For "Mark all as read" it does. For the one item open path, the user is already trying to leave the page, so a failed mark is logged (code only) and the redirect still happens; the item stays unread and counted. Blocking navigation on a bookkeeping failure would be worse. Flagged for Dominic in the ADR 029 consequences.
4. **Requirement 3.5 says a row without a link target renders without a link.** Because of the cascade (fact 2), an Actor page target can disappear only by a handle rename, which the current card fixes, or by a failed card read, where the snapshot handle is used and the worst case is the shared 404. The row therefore drops the link only when no handle can be found at all. The Own page, `/connections`, `/vouches?tab=received` and `/search` always exist.
5. **Requirement 9.2 and 19.2 refer to rows 27 and 64 of `docs/LEGAL.md`.** In the file these are line numbers: line 27 is the data inventory row "Profile views, search appearances, notifications", and line 64 is checklist item 7, "Retention limits ... profile views, notifications ...", currently "Gap. Not decided". The task edits those two entries by content.
6. **Requirement 9.1 changes the Privacy text, and `site.legal.privacyVersion` is `2026-12-01`.** The version is recorded at acceptance (`features/onboarding/terms.ts`). The design does not bump it, because a bump has an effect on users who already accepted. Raised as Dominic_Steps item 5.
7. **Requirement 8.10 says at most one call per visit.** `router.refresh()` and `revalidatePath("/", "layout")` after a relationship action render the profile page again, and each render registers one `after()` call. The Database absorbs it (one row per viewer, page and Nairobi day, no second notification). The guarantee tested is one call per render, and none for the excluded cases.

## Assumptions (open questions)

| Open question | Used answer | Note |
|---|---|---|
| 1 When read | Decided: Mark all button, plus one item on follow, by Server_Action form submit. | Section 5. |
| 2 Inline Accept and Decline | Decided: row always links to `/connections`. Inline answers are **optional and built last**. | Section 11. First cut. |
| 3 Grouping, post pages | One row per view. No grouping. Post pages record nothing. | Grouping is cut. |
| 4 Count for other managed profiles | Acting_Profile only. | |
| 5 When count refreshes | Decided. Section 6. | |
| 6 Where recorded | Decided: `after()`, with prefetch check. | Section 7. |
| 7 Business records under its name | Yes, the Acting_Profile is the viewer. | |
| 8 Repeats | Decided: report and options, no change. | "Repeat notification finding". |
| 9 Older pages | Decided: keyset Cursor, 20 per page, link, no JavaScript. | Section 2. |
| 10 Current or snapshot first | Current card first, snapshot fallback. | Section 3. |
| 11 Browse without being seen | Not in this spec. One Privacy line plus `docs/future-features.md`. | |
| 12 Retention | Not in this spec. Gap recorded in `docs/LEGAL.md`. | |

## Architecture

### Data flow of the Notifications_Screen

```mermaid
flowchart TD
  A[proxy: signed out? redirect to sign-in, no-store] --> B[(app) layout: onboarded gate, getActingContext, unread count]
  B --> C[page.tsx: parseCursor from ?before]
  C --> D[listNotifications: acting id, six types, keyset, limit 21]
  D --> E[getCardProfiles for actor ids]
  E --> F[buildRow per notification: pure, drops unknown types]
  F --> G[render rows: unread rows are forms, read rows are Links]
  G --> H[Older link with Cursor of last shown row]
```

### Data flow of recording a view

```mermaid
sequenceDiagram
  participant V as Viewer browser
  participant P as /[handle] page (server)
  participant D as Supabase (user session)
  V->>P: GET /amina
  P->>P: notFound if handle missing
  P->>P: shouldRecordView(viewer, page, prefetch)
  alt records
    P->>P: supabase = await createClient() (reads cookies now)
    P->>P: after(() => recordView(supabase, viewerId, pageId))
  end
  P-->>V: HTML (no write during render)
  P->>D: rpc record_profile_view (after response)
  D-->>P: ok, or PT422 profile_view.own_page, or other error
  P->>P: log code only
```

### Layering

- Pure: `view-model.ts`, `cursor.ts`, `format.ts`, the `shouldRecordView` function. No database, no request, no `Date.now()`.
- Server only: `queries.ts` (`import "server-only"`), `actions.ts` (`"use server"`), `record-view.ts` (the recorder), the route files.
- Client: only `mark-all-button.tsx` (`useTransition`, like `relationship-button.tsx`).
- RLS stays the real guard. The App adds `.eq("recipient_profile_id", acting)` because the policy allows every profile the login manages (Requirement 1.3).

## Components and Interfaces

### Folder layout

```
src/features/notifications/
  view-model.ts        pure: KNOWN_TYPES, buildRow, safe target check
  cursor.ts            pure: parseCursor, cursorOf, cursorFilter
  format.ts            pure: formatWhen, formatWeekDate, badgeOf, sentenceText
  queries.ts           server: listNotifications, getUnreadCount
  actions.ts           server actions: markAllRead, openNotification
  record-view.ts       shouldRecordView (pure) and recordView (server)
  notification-row.tsx server component: one row (form or Link)
  mark-all-button.tsx  client component
  silence.test.ts      and one *.test.ts per file above
src/app/(app)/notifications/
  page.tsx
  loading.tsx
```

### 1. Constants

```ts
export const KNOWN_TYPES = [
  "connection_request", "connection_accepted", "new_follower",
  "vouch_received", "profile_viewed", "weekly_search_appearances",
] as const;                       // the six values of notification_type
export const PAGE_SIZE = 20;
export const BADGE_CAP = 9;
```

`KNOWN_TYPES` is the single list used by the list query, the count query, mark all and the view model switch. This keeps the list, the count and mark all consistent (Requirements 2.12, 5.11).

### 2. Cursor (Requirements 1.4, 1.6, 1.12, 1.13)

The Cursor is `<created_at>,<id>` in one query parameter: `/notifications?before=2026-12-01T10:00:00.123456%2B00:00,4c1f...`.

```ts
export type Cursor = { createdAt: string; id: string };
export function parseCursor(raw: string | string[] | undefined): Cursor | null; // null on any problem
export function cursorOf(row: { created_at: string; id: string }): string;      // value of ?before=
export function cursorFilter(c: Cursor): string;                                // PostgREST or() text
```

- **`created_at` is kept as the string PostgREST returned.** It has microsecond precision. Passing it through `Date` would cut it to milliseconds, and a row created in the same millisecond could be skipped or repeated. The Cursor never touches `Date`.
- **`parseCursor` is strict.** `created_at` must match `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$` and `id` must pass `uuidSchema`. Anything else, including an array value or a missing part, returns `null` and the page shows the first page with no error. The strict match is also what makes it safe to put the value into a PostgREST filter string.
- **`cursorFilter`** returns `created_at.lt.<ts>,and(created_at.eq.<ts>,id.lt.<id>)`, used as `.or(...)`. With the order `created_at desc, id desc`, this returns exactly the rows after the Cursor (keyset paging).
- **How the next link is made.** The query asks for `PAGE_SIZE + 1` rows. If an extra row came back, the page shows the first `PAGE_SIZE` and an "Older" `<Link prefetch={false} href="/notifications?before=...">` built from the last shown row. No count, no total (as in decision 015).

### 3. The Notification_View_Model (Requirements 2, 3, 10, 11)

```ts
type Raw = { id: string; type: string; actor_profile_id: string | null;
             data: unknown; read_at: string | null; created_at: string };
type CardLike = { handle: string; displayName: string; dotColour: DotColour };

export type Row = {
  id: string;
  unread: boolean;
  name: string | null;              // null: use the translated neutral name (or none for weekly)
  avatar: { name: string; colour: DotColour } | null;
  sentence: { key: StringKey; n?: number };
  weekRange: { start: string; end: string } | null;   // ISO dates, weekly only
  when: string;                     // created_at, formatted in Nairobi time by the component
  target: string | null;            // internal path or null
};

export function buildRow(
  n: Raw,
  cards: ReadonlyMap<string, CardLike>,
  actingHandle: string | null,
): Row | null;                      // null: unknown type, left out of the list
```

Rules, in order:

1. `n.type` not in `KNOWN_TYPES` returns `null`. The page filters nulls out. The query already restricts to the Known_Types (section 4), so this is the second guard (Requirement 2.8, 11.9).
2. `data` is read through a small guard: `isRecord(data)` and string fields only when `typeof === "string"`. A non object `data`, or a missing field, never throws (Requirement 2.9).
3. **Actor resolution** (all types except the weekly one):
   - `card = cards.get(actor_profile_id)`.
   - `name = card?.displayName ?? snapshot.actor_display_name`.
   - `handle = card?.handle ?? snapshot.actor_handle`.
   - If there is no `actor_profile_id`, or no `name`, the row is neutral: `name = null` (the component shows the translated neutral name "Someone"), `avatar = null`, `target = null`. The row does not say anything was hidden (Requirement 2.7, 11.6).
   - Avatar colour is `card.dotColour`; with only a snapshot there is no colour, so a fixed default is used. The snapshot `actor_type` is not needed for any sentence. It is read only to give a business actor the same avatar as a person (no business specific rendering is built), so the field is ignored by the model beyond shape checking. This resolves Conflict 1.
4. **Sentence key** by type: `notifications.connection_request`, `.connection_accepted`, `.new_follower`, `.vouch_received`, `.profile_viewed`. The name is rendered by the component before the sentence, so no name goes into the string.
5. **Target** by type:
   - `connection_request`: `/connections` (Requirement 3.1, 4.6).
   - `connection_accepted`, `new_follower`, `profile_viewed`: `/<handle>` when a handle exists, else `null`.
   - `vouch_received`: `/vouches?tab=received`. No vouch id, no body (Requirement 11.5).
   - `weekly_search_appearances`: `/<actingHandle>` when known, else `/search`.
6. **Weekly row.** No actor, no neutral name, a fixed avatar. `count` must be a finite integer above 0, else the row is **left out** (Requirement 10.4, 11.10). The sentence key is `notifications.weeklyOne` when `count === 1`, else `notifications.weeklyOther`, with `n = count`. `week_start` and `week_end` must both match `^\d{4}-\d{2}-\d{2}$` and be real dates, else `weekRange = null` and the sentence stands alone.
7. `unread = n.read_at === null`. `when` is `n.created_at`.

`buildRow` imports no database, no `next/*`, and does not call `new Date()` for "now". `target` values are built only from a handle that passes the handle format (`^[a-z][a-z0-9_]{2,29}$`); a snapshot handle that fails the format gives `target = null`. This keeps the one item action (section 5) able to accept only paths of a closed shape.

### 4. Queries (Requirements 1, 2.12, 6.2, 11.1, 11.2)

```ts
export async function listNotifications(actingId: string, cursor: Cursor | null):
  Promise<{ ok: true; rows: Raw[]; hasMore: boolean } | { ok: false }>;
export async function getUnreadCount(actingId: string): Promise<number | null>; // null on error
```

List query, through `createClient()` (the user's session):

```ts
let q = supabase.from("notifications")
  .select("id, type, actor_profile_id, data, read_at, created_at")
  .eq("recipient_profile_id", actingId)
  .in("type", [...KNOWN_TYPES])
  .order("created_at", { ascending: false })
  .order("id", { ascending: false })
  .limit(PAGE_SIZE + 1);
if (cursor) q = q.or(cursorFilter(cursor));
```

Unread count query (one query, no join):

```ts
supabase.from("notifications").select("id")
  .eq("recipient_profile_id", actingId).in("type", [...KNOWN_TYPES])
  .is("read_at", null).limit(BADGE_CAP + 1);
// count = data.length, so 10 means "more than 9"
```

Reading at most 10 ids caps the work however many unread rows a profile has. The exact count is not needed because the badge stops at "9+" (Requirement 6.3). Errors are logged with `logDbError("notifications.count", error)` and return `null` (Requirement 6.10). Both queries select only the six columns above and name only the `notifications` table, so no `content_items`, `circles`, `circle_members`, `vouches` or `profile_views` read exists in this feature.

Actor cards come from one `getCardProfiles(ids)` call per page, with the ids of the shown rows only.

### 5. Read state: Server_Actions (Requirements 5, 3.6)

`src/features/notifications/actions.ts`, `"use server"`. Both actions read the Acting_Profile from `getActingContext()` (never from input), use `createClient()` (no secret key), and update only `read_at`.

```ts
export async function markAllRead(): Promise<ActionResult>;          // from relationships/actions
export async function openNotification(formData: FormData): Promise<void>; // marks one, redirects
```

- **`markAllRead`**: `update({ read_at }).eq("recipient_profile_id", acting).in("type", KNOWN_TYPES).is("read_at", null)`. Already read rows are not touched, so `read_at` never moves (Requirement 5.10). On success `revalidatePath("/", "layout")` (the same call the relationship actions use) so the Count_Badge and the list update. On error it logs the code and returns the translated generic message.
- **`openNotification`** receives `id` and `to` from the form. `id` goes through `uuidSchema`. `to` must match a closed list of internal shapes: `^/(connections|search|vouches\?tab=received|[a-z][a-z0-9_]{2,29})$`. It then runs `update({ read_at }).eq("id", id).eq("recipient_profile_id", acting).is("read_at", null)`. Another profile's id, an unknown id or an already read row updates zero rows, and the result is the same for all three (Requirement 5.7). Then `revalidatePath("/", "layout")` and `redirect(to)`. A bad `id` or a bad `to` redirects to `/notifications` and updates nothing (Requirement 5.6). A failed update logs the code and still redirects (Conflict 3). `read_at` is `new Date().toISOString()` from the server clock.
- **Why a form.** An unread row is `<form action={openNotification}>` with two hidden inputs and one submit button that holds the row content. Next.js forms posting to a Server_Action work without client JavaScript. No GET route marks anything, rendering marks nothing, and a prefetch cannot submit a form (Requirement 5.4, 5.12).
- **Read rows** are a plain `<Link prefetch={false} href={target}>` (open in a new tab works, nothing to mark). A row with `target = null` renders as text, with no form and no link.
- **`MarkAllButton`** is a small client component (`useTransition`, shows the translated error on failure, hidden when there is nothing unread on the page and the count is 0). It needs JavaScript; Requirements 1.6 and 5.5 only demand the Older link and the item open path work without it.

### 6. The unread count in the shell (Requirements 6, OQ 4, OQ 5)

Changes to `src/app/(app)/layout.tsx`:

- Move `{ key: "nav.notifications", href: "/notifications" }` from `MORE` into `NAV` (after Connections is not required; it goes first so it is always visible) and remove the placeholder branch use for it.
- After `getActingContext()` succeeds, `const unread = await getUnreadCount(ctx.acting.profileId)` (a second step because it needs the acting id). `navItem` gets an optional `badge` value for this one item.
- The badge: `badgeOf(n)` returns `null` for 0 or `null`, `String(n)` for 1 to 9 and `"9+"` for 10. The link text is the name, then `<span aria-hidden="true">{badge}</span>` and `<span className="sr-only">{label}</span>`. The `sr-only` text is the label ("3 unread notifications", "Notification count: more than 9 unread") so the link name is complete without `aria-label` on a non interactive span (Requirement 6.5).
- Touch target stays `min-h-11` (the shared link class). Six pills and "More" wrap with `flex-wrap`, which the header already uses at 360 px.
- A failed count query renders the link with no badge and never fails the layout.

**When the count refreshes (Requirement 6.7 to 6.9):**

| Event | Refreshes? | Why |
|---|---|---|
| Full page load or browser reload | Yes | The layout renders on the server. |
| `markAllRead`, `openNotification`, `sendRequest`, `respond`, `removeRelationship` | Yes | Each calls `revalidatePath("/", "layout")` (the relationship actions already do). |
| A client side navigation between `(app)` pages (clicking Connections, Search, the Notifications link) | **No** | The shared layout is not rendered again, so the badge can be stale. Accepted. |
| A new notification arriving while the page stays open | **No** | No polling, no realtime. |
| Switching profile with the profile switcher | Yes | The switcher already refreshes the layout; the count is for the new Acting_Profile only. |

This is the only place the design states staleness, as Requirement 6.9 asks.

### 7. The Profile_View_Recorder (Requirements 7, 8)

`src/features/notifications/record-view.ts`:

```ts
export function shouldRecordView(input: {
  viewer: ButtonViewer;      // the page already builds this
  pageProfileId: string;
  prefetch: boolean;
}): { viewerId: string } | null;

export async function recordView(
  supabase: SupabaseClient<Database>, viewerId: string, pageProfileId: string,
): Promise<void>;
```

- **`shouldRecordView` (pure)** returns `{ viewerId: viewer.actingId }` only when `viewer.kind === "onboarded"`, `!prefetch`, and `!viewer.managedIds.includes(pageProfileId)`. Signed out visitors, `needs_setup` users, own and managed pages and prefetches return `null`.
- **`recordView`** calls `supabase.rpc("record_profile_view", { p_viewer, p_viewed })`. On error: if `error.code === "PT422"` and the message includes `profile_view.own_page`, it returns quietly (Requirement 7.5). Any other error calls `logDbError("profile_view.record", error)`, which prints the scope and the code only. The whole body is in `try/catch`; a thrown error logs only `error.name`. It returns nothing and the page never sees a failure.
- **In the page** (`[handle]/page.tsx`), just before the `return`, after the page rows are loaded:

  ```ts
  const rec = shouldRecordView({ viewer, pageProfileId: profile.id, prefetch });
  if (rec) {
    const supabase = await createClient();            // cookies read now, during render
    after(() => recordView(supabase, rec.viewerId, profile.id));
  }
  ```

  The viewer id is the Acting_Profile id from `getActingContext()`, never a parameter, header or cookie value the client could set (the same rule the page already states for `viewerId`).
- **Why `after()` in the page, and not the alternatives.**

  | Option | Verdict |
  |---|---|
  | Write during render | Rejected. Render must stay free of writes, a prefetch or a retry would write, and Requirement 7.3 forbids it. |
  | Client called Server_Action | Rejected (decided). It needs JavaScript, runs on every client mount including bfcache restores, and adds a visible request. |
  | A route handler hit by the client | Same objection as the Server_Action. |
  | **`after()` in the Server Component** | **Chosen.** Runs once per server render, after the response is sent, with the user's session client, no JavaScript needed, and no added latency. |

- **Where it does not run, and why that is already true:**

  | Case | Reason nothing is recorded |
  |---|---|
  | Signed out | `viewer.kind` is `signed_out`. |
  | Signed in, not onboarded | `viewer.kind` is `needs_setup`. |
  | Own or managed page | `managedIds` contains the page id. The Database also raises `own_page`. |
  | Prefetch | `prefetch` is true. |
  | Missing handle | `notFound()` throws before the code is reached. |
  | View as Preview | `/view-as` does not render this page, and the View as code cannot name the RPC (existing Silence_Test). |
  | Search results | The search code never calls the RPC; only `record-view.ts` names it (Silence_Test). |
  | Post pages `/p/<id>` | That page never imports the recorder (Silence_Test). |

- **One page, one call.** `after()` is registered once per render. `revalidatePath` after a relationship action renders the page again and calls the RPC again; the Database keeps one row per viewer, page and Nairobi day and sends no second notification (Conflict 7).
- **Business viewers.** The Acting_Profile is the viewer, so a business records the view under its own name (OQ 7).
- **A view makes the viewer visible.** This is the product's honest statement, added to the Privacy page (section 12).

### 8. The Notifications_Screen (Requirements 1, 2, 3, 4, 13)

`src/app/(app)/notifications/page.tsx` (server component):

1. `const [ctx, lang, sp] = await Promise.all([getActingContext(), getInterfaceLanguage(), searchParams])`. `if (!ctx) redirect("/onboarding")`.
2. `cursor = parseCursor(sp.before)`.
3. `listNotifications(ctx.acting.profileId, cursor)`. On `ok: false` the page renders `<p role="alert">` with `error.generic` and no database detail (Requirement 1.9).
4. `cards = await getCardProfiles(distinct actor ids)`.
5. `rows = items.flatMap((n) => buildRow(n, cards, ctx.acting.handle) ?? [])`.
6. Render: a `<main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">`, `<h1>`, the `MarkAllButton`, an ordered list of `NotificationRow`, and the Older link. Empty state: translated text and nothing else. `metadata = { title: "Pavio", robots: { index: false, follow: false } }`.

`NotificationRow` shows: `InitialsAvatar` (or a neutral round placeholder for the weekly and neutral rows), the name in a `<strong>`, the sentence, the optional week range line, the time, and the Unread_Marker. The Unread_Marker is a visible text label "New" (and a dot with it), so it does not depend on colour. Every interactive element is `min-h-11`. The time is `formatWhen(created_at, lang)` (section 9).

`loading.tsx` shows a translated "Loading notifications" line. This route calls neither `notFound()` nor streams a 404, so the "no `loading.tsx`" rule used on profile and vouch pages does not apply here.

The page changes with the profile switcher because it reads the Acting_Profile on every request and has no per profile cache (Requirement 1.11).

### 9. Formatting and Swahili (Requirements 2.4, 6.5, 10, 14)

`format.ts`:

- `formatWhen(iso, lang)`: `Intl.DateTimeFormat(lang === "sw" ? "sw-KE" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" })`. A fixed zone, the same shortcut as `formatCardDate` ("no per user time zone is stored"). 21:00 UTC shows `00:00` of the next Nairobi day; 20:59 UTC shows `23:59` of the same day.
- `formatWeekDate("YYYY-MM-DD", lang)`: parses the date as a calendar date and formats it with `timeZone: "UTC"`, so a Nairobi calendar date is never shifted. Format is `dateStyle: "medium"`.
- `badgeOf(n)` and `sentenceText(...)` as described above. A small local `fillVars(text, { n, start, end })` replaces `{n}`, `{start}`, `{end}` (the shared `fill` handles only `{n}`).

**Swahili agreement.** Swahili counts of times use the invariable word `mara`: "mara moja" (once), "mara 5". The word `moja` agrees with `mara`, and no noun class change is needed for larger numbers. The unread label counts "arifa" (class 9/10), so the verb form changes between one and many: "Arifa moja haijasomwa" and "Arifa {n} hazijasomwa". The cap form is "Zaidi ya arifa 9 hazijasomwa". Three keys are used for the label (one, other, more than the cap). Swahili strings are not copies of the English plural pair, and every new Swahili string goes in `.kiro/specs/07-notifications/swahili-strings.md` and the pull request (Requirement 14.3). Dominic's review is the first check; the second native speaker check stays open for launch.

String keys (flat, quoted, identical in both files; `en` text shown):

| Key | English |
|---|---|
| `notifications.title` | Notifications |
| `notifications.empty` | Nothing new yet. People who view your page, ask to connect or vouch for you will show up here. |
| `notifications.loading` | Loading notifications |
| `notifications.error` | We could not load your notifications. |
| `notifications.someone` | Someone |
| `notifications.new` | New |
| `notifications.older` | Older |
| `notifications.markAll` | Mark all as read |
| `notifications.markError` | We could not mark them as read. |
| `notifications.connection_request` | asked to connect with you |
| `notifications.connection_accepted` | accepted your request |
| `notifications.new_follower` | started following you |
| `notifications.vouch_received` | vouched for you |
| `notifications.profile_viewed` | viewed your page |
| `notifications.weeklyOne` | You appeared in search once |
| `notifications.weeklyOther` | You appeared in search {n} times |
| `notifications.weekRange` | {start} to {end} |
| `notifications.unreadOne` | 1 unread notification |
| `notifications.unreadOther` | {n} unread notifications |
| `notifications.unreadMany` | More than 9 unread notifications |
| `legal.privacy.visibilityHeading` | Who can see that you visited |
| `legal.privacy.visibilityBody` | When you are signed in and open someone's page, they can see that you visited. This applies to your person page and to any business page you act as. |

`nav.notifications` already exists. If inline answers are built, `notifications.accept` and `notifications.decline` are added (or the existing connection strings are reused). `fill.test.ts` and the "same keys" hook keep `en.ts` and `sw.ts` aligned.

### 10. Caching and routes (Requirement 13)

- `proxy.ts`: add `"/notifications"` to `APP_ROUTES`. This gives the signed out redirect to `/sign-in?next=%2Fnotifications` and `Cache-Control: private, no-store` on the page and on the Server_Action POSTs. `proxy.test.ts` gets the new case.
- `network-only.ts`: add `"/notifications"` to `NETWORK_ONLY_PREFIXES`; `network-only.test.ts` gets the case.
- `robots.ts`: add `"/notifications$"`, `"/notifications?"`, `"/notifications/"` (the three form style, so a handle that merely starts with the word is not blocked); `robots.test.ts` gets the case.
- `reserved-handles.test.ts`: no change; it reads the migrations and the route tree and `notifications` is already reserved (fact 11).
- The Server_Actions return no cacheable body (a redirect, or a small JSON result).

### 11. Optional inline Accept and Decline (Requirement 4, first thing cut)

Built last, only if time allows. When built: the page calls `getMyRelationships(acting)` once, and only if the page has a `connection_request` row. A row shows two buttons only while a relationship exists with `other_profile_id === actor_profile_id`, `type === "connection"`, `direction === "incoming"` and `status === "pending"`. The buttons call the existing `respond({ relationshipId, accept })` (no second write path) and show an error through `mapDbError` on failure. `respond` already calls `revalidatePath("/", "layout")`. When cut, the row has no button and keeps its link to `/connections`. No design element elsewhere depends on this section.

### 12. Privacy page line and LEGAL.md (Requirement 9)

- `LegalPage` gets one more section id `visibility` in `SECTIONS.privacy` (after `data`), using the two keys above. No change to `site.legal.privacyVersion` (Conflict 6).
- `docs/LEGAL.md` is updated in one edit with all three items required by Requirement 9.2: (a) viewer visibility: signed in visits are visible to the page owner; (b) the retention gap for profile views and notifications (checklist item 7 stays "Gap. Not decided" with views and notifications named); (c) the decision that a "browse without being seen" switch is not in this spec and needs a migration, recorded in `docs/future-features.md`.

### 13. The Silence_Test (Requirement 16)

`src/features/notifications/silence.test.ts` scans `src/features/notifications` and `src/app/(app)/notifications` (non test `.ts` and `.tsx`), in the style of the Spec 05 and 06 tests, with the same "rules fire on bad input" block and "real files are clean" block. It fails on:

- any `.from("<name>")` where the name is not `notifications` or `profiles` (the second is read through `getCardProfiles`, which sits outside this folder, so in practice only `notifications` appears);
- any `.rpc("<name>")` where the name is not `record_profile_view`;
- the words `content_items`, `item_circles`, `circle_members`, `private_name`, `member_label`, `show_member_label`, `story_views`, `profile_views`, `reference_id`, `circle_id`;
- an import of `@/lib/supabase/admin`, the word `admin`, or `SUPABASE_SECRET`/`service_role`;
- `console.*` that prints `.message`;
- a `<Link` without `prefetch={false}`;
- `dangerouslySetInnerHTML`, `fetch(`, `localStorage`.

Two more checks sit in the same file: `record_profile_view` appears in exactly one source file under `src` (the whole `src` tree is scanned for it, tests excluded), and `src/app/(public)/[handle]/page.tsx` contains one `recordView(` and it is inside an `after(`. The existing View as Silence_Test is not changed and must still pass: nothing is added under `src/features/view-as` or `src/app/(app)/view-as`.

## Data Models

No schema change. The App types:

```ts
type NotificationType = (typeof KNOWN_TYPES)[number];
type Snapshot = { actor_handle?: string; actor_display_name?: string; actor_type?: "person" | "business" };
type WeeklyData = { count: number; week_start: string; week_end: string };   // from data, validated
type Cursor = { createdAt: string; id: string };
```

Both `Snapshot` and `WeeklyData` are read with guards from `Json`, never cast. All access is through the signed in user's client. The list columns are listed in fact 1.

### Repeat notification finding (Requirement 12)

From `relationships_guard_insert`, `relationships_after_insert`, `remove_relationship` (read, not run on the hosted project):

- Every insert into `relationships` fires `private.notify`: a `connection_request` to the target for a connection, a `new_follower` to the business for a follow. There is no dedupe. Insert is the only trigger point, so an update does not notify, except the pending to accepted change, which creates `connection_accepted`.
- A pending duplicate is refused (`PT409 relationship.exists`), so spam needs a delete in between. A follower can delete their own follow at any time (`remove_relationship`, rule 8.14), and a requester can delete their own pending or declined request (rule 8.15). A declined request reads as pending to the requester, so cancel and request again is open to them.
- **Result:** follow, unfollow, follow again creates a new `new_follower` each time; request, cancel, request again creates a new `connection_request` each time. Each adds one unread notification to the recipient, and each counts towards the Unread_Count (up to the "9+" cap). The tool for abuse is the user's own login; the cost is notification noise, not a leak of private data.
- **Remediation options (none applied, Dominic decides):**
  1. No change. The cap on the badge and the list limit what a recipient sees, and the Terms/abuse tools are a separate gap.
  2. One unread notification per actor, recipient and type: a partial unique index plus `on conflict do nothing` (or an update of `created_at`) in `private.notify`. A migration, with a pgTAP test.
  3. A time window (for example one per actor, recipient and type per day), in `private.notify`. A migration, with a pgTAP test.
  4. Rate limit unfollow and cancel, in `remove_relationship`. A migration, a larger change.

  The task reports this and stops. No migration, trigger change or App workaround is added without approval (Requirement 12.2).

### Weekly cron job check (Requirement 10.6)

A read-only check done in a task, not now. Run with the Supabase MCP `execute_sql` (read only), or Dominic runs it in the SQL editor if the role cannot read the `cron` schema:

```sql
select jobid, jobname, schedule, active from cron.job where jobname = 'pavio-weekly-search-summary';
select status, start_time, return_message from cron.job_run_details
  where jobid = (select jobid from cron.job where jobname = 'pavio-weekly-search-summary')
  order by start_time desc limit 5;
select count(*) from public.notifications where type = 'weekly_search_appearances';
```

The answer (exists, active, schedule, last runs, number of weekly rows) is written in the pull request. The job and the function are not changed.

## Invariants (example based tests, no property tests)

This spec has no property based tests and no `fast-check` (Requirements 15.8, 17.3). The inputs are small closed sets (six types, a handful of cases), so concrete tables of examples cover them. The invariants below are written as "for any" statements and verified by named example tests in Vitest, with a table of inputs.

**Invariant 1: Only the Acting_Profile's Known_Type rows are read and changed.** For any Acting_Profile id, `listNotifications`, `getUnreadCount`, `markAllRead` and `openNotification` build queries whose filters are exactly `recipient_profile_id = acting`, plus `type in KNOWN_TYPES` for list, count and mark all, and `read_at is null` for both updates. Verified with a recording fake client and two example profiles. **Validates: Requirements 1.2, 1.3, 2.12, 5.2, 5.7, 5.11**

**Invariant 2: A prefetch, a Preview and every excluded visit record nothing.** For any input to `shouldRecordView` where the viewer is signed out, not onboarded, the page is managed or own, or `prefetch` is true, the result is `null`; for a signed in onboarded viewer on another profile with `prefetch` false, it is `{ viewerId: actingId }`. Verified with an input table. The View as and search code cannot name the RPC (Silence_Test). **Validates: Requirements 7.1, 8.1 to 8.10**

**Invariant 3: A recording failure never reaches the viewer.** `recordView` resolves without throwing for `PT422 profile_view.own_page`, any other error object, and a thrown exception; it logs only the code or the error name. Verified with a fake client and a spy on `console.error`. **Validates: Requirements 7.4, 7.5, 11.8**

**Invariant 4: The view model never throws and never reveals.** For each of the six types, a missing actor, a non object `data`, a missing field, an unknown type and a bad weekly count or date, `buildRow` returns a valid `Row` or `null`, and its output contains no vouch text, circle word or other `data` field than those listed. Verified with a table of examples. **Validates: Requirements 2.1 to 2.12, 3, 10.4, 11.1, 11.5, 11.6, 11.9**

**Invariant 5: The Cursor is exact and safe.** A Cursor taken from a row and used by `cursorFilter` selects strictly the rows after it in `created_at desc, id desc` order, including rows with the same `created_at`; any malformed Cursor returns `null`. Verified by running the filter's semantics against an in memory sorted list of example rows and a table of malformed values (missing part, bad timestamp, bad uuid, array, injection text such as `x),or(` ). **Validates: Requirements 1.12, 1.13**

**Invariant 6: The badge and the label agree for every count.** `badgeOf` returns nothing for 0, the digit for 1 to 9 and `"9+"` for 10, and the label text for 1, 2, 9 and 10 matches the Swahili and English forms above. **Validates: Requirements 6.3 to 6.5, 15.2, 15.4**

**Invariant 7: Marking is idempotent and bounded.** Calling the mark actions twice with the same input gives the same recorded filters and no change to an already read row; a non uuid id, a bad `to`, or another profile's id writes nothing. **Validates: Requirements 5.6, 5.7, 5.10**

**Invariant 8: Nairobi time.** For any instant, `formatWhen` shows the Nairobi wall time (UTC plus 3); 20:59 UTC and 21:00 UTC straddle midnight. **Validates: Requirements 2.4, 15.3**

## Error Handling

| Situation | Behaviour |
|---|---|
| Signed out request to `/notifications` | `proxy.ts` redirects to `/sign-in?next=...` with `private, no-store`. |
| Signed in, not onboarded | The `(app)` layout redirects to `/onboarding`. |
| List query fails | `role="alert"` with `error.generic`; the code is logged through `logDbError`. The shell still renders. |
| Card read fails | Rows use the snapshot name and handle. Empty snapshot gives the neutral row. |
| Malformed `before` | The first page, no error. |
| Unknown type, bad weekly count | The row is left out; the screen does not say anything was left out. |
| `data` missing or not an object | The row is built from the card, or is neutral. |
| Count query fails | The link shows with no badge; the layout does not fail. |
| `markAllRead` fails | The button shows `notifications.markError`; the code is logged; rows stay unread. |
| `openNotification` bad id or bad `to` | Updates nothing, redirects to `/notifications`. |
| `openNotification` update fails | The code is logged; the redirect still happens (Conflict 3). |
| Another profile's id sent to a mark action | Zero rows updated; same result as an unknown id. |
| `record_profile_view` fails | Nothing is shown; the code or error name is logged. |
| `record_profile_view` raises `own_page` | Treated as nothing to do, not logged. |
| Inline `respond` fails (optional) | Message through `mapDbError`; the row stays. |

Logging: only the scope and the error code (`logDbError`) or `error.name`. No `error.message`, no handle, no display name, no `data` content.

## Testing Strategy

PBT is not used in this spec. The user constraints rule it out, and the logic is a pure view model over closed sets, a cursor, formatting and thin database calls, which concrete examples cover. All tests are example based Vitest, pgTAP runs and Playwright. Test files sit next to the code.

**Vitest (unit project, `npm test`):**

- `view-model.test.ts`: the six types with current card and with snapshot only; neutral row; unknown type; non object, empty and partial `data`; weekly with count 1, 2, large, 0, `"3"`, `1.5`, bad dates; targets for each type including a bad snapshot handle; no field outside the allowed list in the output (Invariant 4).
- `cursor.test.ts`: `parseCursor` on valid, missing part, bad timestamp, bad uuid, array, injection text; `cursorOf` round trip; `cursorFilter` semantics on an in memory list with equal `created_at` values (Invariant 5).
- `format.test.ts`: `formatWhen` at 20:59 and 21:00 UTC, in both languages; `formatWeekDate`; `badgeOf` for 0, 1, 9, 10; label and weekly sentence for counts 0, 1, 2 and 25 in English and Swahili, including "mara moja", "mara 5", "Arifa moja haijasomwa", "Arifa 2 hazijasomwa", "Zaidi ya arifa 9 hazijasomwa".
- `queries.test.ts` and `actions.test.ts`: a recording fake of the Supabase builder to check filters (Invariants 1 and 7); `redirect` mocked; bad `to`; `revalidatePath` called once; no admin import.
- `record-view.test.ts`: `shouldRecordView` input table (Invariant 2); `recordView` with a fake client for success, `own_page`, other error and a throw (Invariant 3).
- The new Silence_Test (section 13), plus the existing view as Silence_Test and `reserved-handles.test.ts` unchanged and passing.
- Extended in place: `proxy.test.ts`, `network-only.test.ts`, `robots.test.ts`, and the strings key check.

**What the unit tests cannot prove.** That `after()` runs once per server render in the real page is covered by the source scan check in the Silence_Test (one `recordView(` inside `after(` and no other file names the RPC), not by a rendered page. The signed in end to end flow can confirm it if a login exists (below).

**pgTAP:** no new file, because there is no migration. Run `12_signals.test.sql` and `20_circle_silence.test.sql` (in groups, per `AGENTS.md`) and report. If a gap forces a migration (none found), a pgTAP test comes with it and Dominic approves first.

**Playwright (360 px and 1440 px):** signed out `/notifications` redirects to `/sign-in?next=%2Fnotifications` and carries `private, no-store`; the service worker does not cache `/notifications`; `/robots.txt` lists the three entries. A signed in flow (Brian views Amina, requests; Amina sees the badge, opens, accepts; Brian sees the accepted row) runs only if a seeded demo login that exposes no secret exists in the local environment; otherwise the skip and the reason are recorded, as in Specs 02 to 06. Credentials are never printed or committed.

**Commands:** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, the pgTAP files above, and the advisors (anything new against the baseline in `docs/SECURITY.md` is a finding). The property suite is not run and no property test is added.

## Dominic_Steps

1. **Approve the Swahili strings.** The developer lists every new Swahili string in `swahili-strings.md` and the pull request, and stops for review.
2. **Decide the repeat notification option** from "Repeat notification finding" (none, one unread per actor, a time window, or rate limit). The developer applies nothing until he decides.
3. **Weekly job check.** If the MCP role cannot read the `cron` schema, Dominic runs the three queries above in the Supabase SQL editor and pastes the result.
4. **To see all six types by eye** (the developer reads the seed read only first and reports which already exist):
   1. Sign in as Brian and open Amina's page. This records one `profile_viewed` for Amina (once per Nairobi day).
   2. As Brian, press Connect on Amina's page. This creates `connection_request`.
   3. Sign in as Amina. The header shows the count. Open Notifications and see both rows.
   4. As Amina, accept Brian's request on `/connections`. Sign in as Brian: `connection_accepted` appears.
   5. As Brian (acting as the person), follow the cafe business page. Switch to the cafe in the profile switcher: `new_follower` appears for the cafe only.
   6. As Brian, write a vouch for Amina (they are connected). Amina sees `vouch_received` with no vouch text.
   7. `weekly_search_appearances` cannot be made from the App. Dominic either waits for Monday 05:00 UTC, or runs `select private.send_weekly_search_summaries();` himself in the SQL editor on `pavio`, after search appearances exist. The developer does not run the private function and does not touch `supabase/seed/` without his approval.
5. **Decide whether the Privacy text change bumps `privacyVersion`** (Conflict 6). Default: no bump.
6. **Merge** the pull request after the three reviewers' Critical and High findings are fixed. Only Dominic merges.

## Decisions to record

Highest existing is `028-owner-gallery-reads.md`, so the next numbers are:

- **029 Read state model:** Mark all button plus one item on follow by Server_Action form submit; never on render, prefetch or GET; the one item failure still redirects; `to` accepted only from a closed set of internal paths.
- **030 View recording with `after()`:** why not render, not a client action; client created before `after`; the pure `shouldRecordView`; business viewers record under their own name; one call per render and the Database dedupes.
- **031 Notification rows from type and actor, and keyset paging:** current card first, snapshot fallback, neutral row, unknown types left out; sentence keys without the name; Cursor keeps the raw microsecond timestamp.
- **032 Unread count and refresh:** bounded `limit 10` read, "9+" cap, layout level, refresh only on full load and on revalidating actions, stale after client navigation.
- **033 Repeat notifications (pending Dominic):** the finding and the chosen option, written after he decides.

## Cut list (first to last, if time runs short)

1. Inline Accept and Decline (section 11). The row still links to `/connections`.
2. Grouping of views (already not built).
3. Older pages (section 2): keep only the newest 20 and drop the Cursor and the link. `parseCursor` and the test then go too.
4. The Mark all button (the one item path and the count still work).

Never cut: view recording and its exclusions, the Silence_Test, the Acting_Profile filter, `no-store` and the route entries, the Privacy line, the three reviews.

## Risks and open points

1. **Keyset filter text.** `cursorFilter` is checked against an in memory model in tests, but the PostgREST `or(... and(...))` text with a `+00:00` timestamp has not been run against the hosted project here. Task 5 checks it once with a read only signed in query. Seeded accounts may have fewer than 21 notifications, so the check lowers `PAGE_SIZE` through a constant for the manual test only, and restores it.
2. **`after()` and the session client.** The design relies on the client created before `after()` keeping its cookies (fact 8). If a later Next change forbids that, the fallback is a small Server_Action called once, which Requirement 7.3 and OQ 6 rule out, so the question would go back to Dominic.
3. **Badge staleness.** Accepted for client side navigation (section 6).
4. **No dedupe for repeat notifications.** Left as it is until Dominic decides.
5. **No retention for views and notifications.** Rows stay until the profile is deleted. Recorded in `docs/LEGAL.md` (Requirement 9.2) and `docs/future-features.md`.
6. **Visible visits.** Every signed in visit is shown to the owner with the viewer's name. There is no way to browse without being seen yet. The Privacy line is the honest minimum; the switch needs a migration and is in `docs/future-features.md`.
7. **Unread count reads up to 10 rows on every full page load of any `(app)` route.** Cheap with the existing index, but it is one extra round trip after `getActingContext`. A function that returns the count in one call would be a migration, not justified yet.
