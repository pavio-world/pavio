# Design Document

## Overview

Spec 05 builds the screens and server code around the finished Spec 00 vouch functions, and the first two real sections of a profile page. It adds:

- the Vouch_Button on the Public_Profile_Page, decided by one pure function, `decideVouchButton`;
- the Vouch_Form at `/vouches/new?to=<handle>` and `/vouches/<id>/edit`, and the Vouches_Screen at `/vouches` with a Written_Tab (Top 8 management) and a Received_Tab (hide and show);
- the Vouch_Schema (shared by form and actions), the Top8_Logic, the Vouch_Queries (reads) and the Vouch_Actions (writes);
- the profile page reading `page_items` once per render and showing `top8` and `received` through the same `SectionList` and Section_Registry that the Preview_Screen uses;
- the Card_Profile_Helper, the Top8_Card and Endorsement_Card renderers, and an additive extension of `RendererProps`;
- the Error_Map scope argument and the vouch rows, the Vouches nav link, the Search_Trust line on the search card;
- caching changes (every profile response `private, no-store`) and a prefetch guard on the profile page;
- two migrations, both approved by Dominic: the reserved handle `vouches`, and a revoke of select on `vouches.updated_at`.

The database stays the only place that decides who sees a vouch. The App adds no visibility rule, no ranking, no second SQL function, no secret key and no `NEXT_PUBLIC_` variable. No property based test is written or run (Req 29).

### Key design decisions

| Decision | Choice | Why |
|---|---|---|
| Form routes | `/vouches/new?to=<handle>` for create, `/vouches/[id]/edit` for edit, both in `(app)`. | Req 2.1. The form needs the author's circle names, and the circle silence test forbids public profile code from importing circle code (Fact 7). The `to` value is a public handle, so it is safe in a URL and in `?next=`. Vouch text never goes in a URL (Req 22.6). |
| Where the circle list is read | In the two route files (`new/page.tsx`, `[id]/edit/page.tsx`) with `listCircles`. Nothing under `src/features/vouches/` imports `features/circles`. | Req 1.9, 28.6. The form component gets plain `{ id, label }` props. |
| Loading state | `/vouches` wraps its list in `<Suspense>` inside `page.tsx`. No `loading.tsx` anywhere under `/vouches`. | `new` and `[id]/edit` call `notFound()` and must answer 404 before streaming starts (same reason as `[handle]`). |
| Top 8 edits | A button posts an operation (`feature`, `unfeature`, `up`, `down`, `swap`). The action reads the current ordered list from the Database, applies Top8_Logic, validates the result, and calls `set_top8` once with the full list. | Req 6.5. A stale page cannot overwrite a newer list with an old one. The Database still enforces the limit and unique positions. |
| Audience reads | `item_audience` only for the author's featured vouches (at most 8 calls, in parallel) on the Written_Tab, and one call in the edit form. | Req 5.6, 7.2, 26.2. No batch function is needed because only featured vouches need a note. |
| Multi change edit | The action reads the vouch and its audience, compares, and sends only what changed: body first, then `set_item_audience`. After a failure it stops, revalidates and returns the mapped error. | Req 4.1 to 4.4. |
| Hide and show | Direct `update` of `hidden_by_subject` filtered to `subject_profile_id = acting`. | Req 9.2. The guard trigger already refuses anyone else. |
| Page data | One `page_items(owner, viewer)` call in `src/features/profiles/page-rows.ts`, skipped for a prefetch request. | Req 11.1, 15.4. The view-as silence scan bans the word `page_items`, so the call lives under `profiles/`. |
| Shared list | `SectionList` gets explicit props (`sections`, `showEmpty`, `headings`, `top8Prompt`). The page and the preview import the same file. | Req 13. |
| Card profile fields | One new server-only helper, `getCardProfiles(ids)` in `src/features/profiles/card-profiles.ts`, replaces `getDisplayNames`. | Req 11.7, 13.2. One `.in("id", ids)` read of public fields: `id, handle, display_name, dot_colour`. |
| Cache | Every non prefetch response for a single segment handle shaped path is `private, no-store`, signed in or not. The page also skips vouch rows when it sees a prefetch header. | Req 15. Defence in depth: the matcher skips the proxy for prefetch, so the page cannot rely on the proxy. |
| `updated_at` | Revoke select on the column from `anon` and `authenticated`. The trigger keeps maintaining it. | Fact 9, Req 18. Closes a confirmed leak of the hidden flag. |
| Error_Map | `mapDbError(error, scope = "relationship")`. Vouch codes get their own rows. Only `acting.not_allowed` differs by scope. | Req 3.5, 3.6. Default scope keeps every existing call unchanged. |

## Architecture

### Data flow

```mermaid
flowchart TD
  subgraph Profile page /[handle]
    A[Request] --> PX[proxy.ts: no-store for every profile path, signed in or out]
    PX --> PG[page.tsx server component]
    PG --> PF{prefetch headers?}
    PF -- yes --> HDR[header only, no vouch rows]
    PF -- no --> AC[getActingContext: viewer = acting id or null]
    AC --> PI[getPageRows: rpc page_items owner, viewer]
    AC --> VS[getVouchState: findMyVouchAbout + decideVouchButton]
    PI --> GR[groupRows: top8, received only]
    GR --> CP[getCardProfiles: one .in id query on public fields]
    CP --> SL[SectionList sections top8, received]
    SL --> RG[registry: Top8Card, EndorsementCard]
    VS --> VB[VouchButton]
  end
  subgraph Preview /view-as
    P2[page.tsx] --> VA[rpc view_as]
    VA --> GR2[groupRows: all four]
    GR2 --> CP2[getCardProfiles]
    CP2 --> SL2[same SectionList, showEmpty]
  end
  subgraph Vouches screen /vouches
    V1[page.tsx tabs] --> Q1[Vouch_Queries]
    Q1 --> DB1[(vouches select granted columns, item_audience, my_received_vouches)]
    V1 --> W1[written-list / received-list client components]
    W1 --> ACT[Vouch_Actions server actions]
    ACT --> DB2[(create_vouch, set_item_audience, set_top8, update body, update hidden_by_subject, delete)]
  end
```

### Sequence: swap in the Top 8

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as saveTop8 action
  participant D as Postgres
  B->>A: { op: "swap", outId, inId }
  A->>A: acting profile from getActingContext
  A->>D: select featured vouches of acting, ordered by top8_position
  D-->>A: current ids
  A->>A: swap(ids, outId, inId) then validateList
  A->>D: rpc set_top8(acting, ids)
  D-->>A: ok or error
  A->>A: revalidatePath("/vouches"), also on failure
  A-->>B: { ok } or { ok: false, message }
```

### Layering

- `src/app/(app)/vouches/**` and the profile page: thin route files that read, compose and render.
- `src/features/vouches/`: pure logic, the two data modules, components. It is the only place that names the `vouches` table.
- `src/features/profiles/`: gains `card-profiles.ts` and `page-rows.ts`. `src/features/view-as/`: `SectionList` and the registry change.
- `src/lib/supabase/errors.ts`: the Error_Map. Database: two migrations, no function added.

## Components and Interfaces

### Folder layout (every file this spec creates or changes)

```
src/
  app/
    (app)/vouches/page.tsx              NEW  Vouches_Screen, tabs, Suspense, noindex
    (app)/vouches/new/page.tsx          NEW  create form route (no loading.tsx)
    (app)/vouches/[id]/edit/page.tsx    NEW  edit form route (no loading.tsx)
    (app)/layout.tsx                    EDIT Vouches nav link
    (app)/view-as/page.tsx              EDIT getCardProfiles, new SectionList props
    (public)/[handle]/page.tsx          EDIT prefetch guard, page rows, vouch state, SectionList
    robots.ts                           EDIT "/vouches$", "/vouches?", "/vouches/" (+ robots.test.ts)
  proxy.ts                              EDIT "/vouches" in APP_ROUTES; no-store for every profile path (+ proxy.test.ts)
  lib/pwa/network-only.ts               EDIT "/vouches" (+ network-only.test.ts)
  lib/supabase/errors.ts                EDIT scope argument and vouch rows (+ errors.test.ts)
  config/strings/en.ts, sw.ts           EDIT new vouch.* keys and 3 search.card.* keys
  features/
    profiles/
      card-profiles.ts                  NEW  CardProfile, getCardProfiles (server only) (+ test)
      page-rows.ts                      NEW  getPageRows: the only page_items caller (server only) (+ test)
      public-profile.tsx                EDIT VouchButton slot and children (sections)
    view-as/
      queries.ts                        EDIT remove getDisplayNames
      registry.ts                       EDIT RendererProps optional author, subject; two entries
      section-list.tsx                  EDIT new props, cap with <details>, owner prompt slot
    search/
      result-card.tsx                   EDIT trust line (+ result-card.test.ts)
      result-view-model.ts              unchanged (searchTrust already in the model)
    vouches/
      button-state.ts                   NEW  decideVouchButton, VouchState (+ test)
      schema.ts                         NEW  Vouch_Schema, normaliseBody, countPoints (+ test)
      top8-logic.ts                     NEW  feature, unfeature, moveUp, moveDown, swap, validateList (+ test)
      view-models.ts                    NEW  toTop8Card, toEndorsementCard, toWrittenRow, toReceivedRow (+ test)
      queries.ts                        NEW  Vouch_Queries (server only) (+ test with a mocked client)
      actions.ts                        NEW  Vouch_Actions ("use server") (+ test with a mocked client)
      vouch-button.tsx                  NEW  Vouch_Button (server component)
      vouch-form.tsx                    NEW  client form, native radios and checkboxes
      written-list.tsx, received-list.tsx  NEW  client lists calling actions
      top8-card.tsx, endorsement-card.tsx  NEW  pure display renderers
      owner-prompt.tsx                  NEW  Owner_Prompt line with link to /vouches
      silence.test.ts                   NEW  source scan (Req 28)
supabase/
  migrations/<ts>_reserve_vouches_handle.sql           NEW
  migrations/<ts>_revoke_vouches_updated_at_select.sql NEW
  tests/01_schema.test.sql, 17_terms_acceptances.test.sql  EDIT
  tests/21_vouches_updated_at.test.sql                 NEW
tests/e2e/vouches.spec.ts                              NEW
docs/decisions/017 to 022, docs/reviews/05-privacy-review.md, ARCHITECTURE, SECURITY, DATABASE, LEGAL, future-features, PROGRESS, DEVLOG  NEW or EDIT
docs/kiro-prompts/05-vouches-top8.md                   committed on its own first (Req 34.2)
```

Routes and reserved words. `vouches` is a single segment that fits the handle format, so the migration must be applied before the `(app)/vouches` folder exists, or `reserved-handles.test.ts` fails. `new` and `[id]` are second segments and are never handles. A non uuid `[id]` calls `notFound()`. The tab is a query: `/vouches?tab=received` (anything else means `written`), read with a Zod `z.enum(["written", "received"]).catch("written")`.

Robots. Requirement 19.3 names `/vouches$` and `/vouches/`. The Vouches_Screen also has a query form (`?tab=received`), so the design adds `/vouches?` as Spec 04 did for `/search?`. A bare `/vouches` prefix is never used, because it would block handles that start with `vouches`. The test copies the small matcher from `robots.test.ts`.

### 1. decideVouchButton (Req 1)

`src/features/vouches/button-state.ts` has no Supabase, Next.js or React import. It reuses the three types of `relationships/button-state.ts` (type only imports).

```ts
import type { ButtonViewer, ButtonPage, ButtonRelationship } from "@/features/relationships/button-state";

export type VouchState = "none" | "sign_in" | "vouch" | "edit";

export function decideVouchButton(
  viewer: ButtonViewer,
  page: ButtonPage,
  rel: ButtonRelationship,
  existingVouchId: string | null,
): VouchState;
```

The nine rows of Requirement 1.2, first match wins:

```ts
if (viewer.kind === "signed_out") return "sign_in";                            // 1
if (viewer.kind === "needs_setup") return "none";                              // 2
if (viewer.managedIds.includes(page.id)) return "none";                        // 3 (covers the acting profile)
if (viewer.actingType === "business" && page.type === "person") return "none"; // 4
if (existingVouchId) return "edit";                                            // 5
const accepted = rel?.type === "connection" && rel.status === "accepted";
if (viewer.actingType === page.type && accepted) return "vouch";               // 6 and 7
if (viewer.actingType === "person" && page.type === "business"
    && rel?.type === "follow" && rel.direction === "outgoing") return "vouch"; // 8
return "none";                                                                 // 9
```

The function only chooses which button to show. The Database guards (`vouches_guard_insert`) remain the rule (Req 23.3).

**How the page gets its inputs.** `[handle]/page.tsx` already builds `viewer` (`ButtonViewer`, with `managedIds`), the relationship row `rel`, and `profile`. It adds one call for an onboarded viewer:

```ts
// queries.ts, server only
export async function getVouchState(
  viewer: ButtonViewer, page: ButtonPage, rel: ButtonRelationship,
): Promise<{ state: VouchState; vouchId: string | null }>;
```

`getVouchState` runs `findMyVouchAbout(viewer.actingId, page.id)` only when the viewer is onboarded and the page is not a managed page or a business-to-person pair (it would be `none` anyway), then calls `decideVouchButton`. `findMyVouchAbout` is `from("vouches").select("id").eq("author_profile_id", actingId).eq("subject_profile_id", page.id).maybeSingle()`: granted columns only, author scoped. `queries.ts` imports nothing from `features/circles`, so the public page can import it (Req 1.9, 28.6).

**`VouchButton`** (`vouch-button.tsx`, server component, props `state`, `handle`, `vouchId`, `lang`):

| State | Output |
|---|---|
| `none` | `null`, no placeholder (Req 1.3) |
| `sign_in` | `<Link href={`/sign-in?next=/${handle}`} prefetch={false}>` with `vouch.button.signIn` |
| `vouch` | `<Link href={`/vouches/new?to=${handle}`} prefetch={false}>` with `vouch.button.vouch` |
| `edit` | `<Link href={`/vouches/${vouchId}/edit`} prefetch={false}>` with `vouch.button.edit` |

It is a `Button asChild variant="outline"` (44 px, focus ring from the shared `Button`). `PublicProfile` renders it next to `cta` in one flex row, and renders `children` (the sections) after the links. The public page then shows two "Sign in" links to a signed out visitor ("Sign in to connect" and "Sign in to vouch"); Req 1.4 asks for this, so it stays and is listed under Risks.

### 2. The Vouch_Schema (Req 21, 2.4, 6.9)

`src/features/vouches/schema.ts`, imported by `vouch-form.tsx`, `actions.ts` and the tests. Zod 4.

```ts
export const BODY_MAX = 500;
export const countPoints = (s: string) => Array.from(s).length;      // same unit as Postgres char_length

// \r\n to \n, strip control characters except \n (this also removes lone \r and tabs), trim.
export const normaliseBody = (s: string) =>
  s.replace(/\r\n/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim();

export const bodySchema = z.string().transform(normaliseBody)
  .refine((s) => countPoints(s) >= 1 && countPoints(s) <= BODY_MAX);

export const audienceSchema = z.enum(["public", "connections", "circles"]);

// circleIds is required (at least one, no duplicates) only for "circles"; for the others it must be empty or absent.
export const vouchInputSchema = z.discriminatedUnion("audience", [
  z.object({ audience: z.literal("public"), body: bodySchema }),
  z.object({ audience: z.literal("connections"), body: bodySchema }),
  z.object({ audience: z.literal("circles"), body: bodySchema,
             circleIds: z.array(uuidSchema).min(1).refine((a) => new Set(a).size === a.length) }),
]);
export const createVouchSchema = z.object({ subjectId: uuidSchema }).and(vouchInputSchema);
export const updateVouchSchema = z.object({ vouchId: uuidSchema }).and(vouchInputSchema);
export const top8ListSchema = z.array(uuidSchema).max(8).refine((a) => new Set(a).size === a.length);
export const top8OpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.enum(["feature", "unfeature", "up", "down"]), vouchId: uuidSchema }),
  z.object({ op: z.literal("swap"), outId: uuidSchema, inId: uuidSchema }),
]);
export const hideSchema = z.object({ vouchId: uuidSchema, hidden: z.boolean() });
export const deleteSchema = z.object({ vouchId: uuidSchema });
// Reads a FormData the same way on the client (for the counter) and the server.
export function readVouchForm(fd: FormData): unknown;   // { audience, body, circleIds: fd.getAll("circleIds") }
```

The client counter shows `countPoints(normaliseBody(value))` against `BODY_MAX`, so it agrees with the server (Req 21.6). With `public` or `connections` selected the form sends no `circleIds` (the checkboxes are only rendered for `circles`, and the action ignores any other key because the discriminated union strips unknown keys).

### 3. Write paths (Req 3, 4, 6, 9, 23)

`src/features/vouches/actions.ts` (`"use server"`) follows the `circles/actions.ts` shape: parse with Zod, take the acting profile from `getActingContext()`, use the session `createClient()`, map errors with `mapDbError(error, "vouch")`, log with `logDbError(scope, error)` (scope and code only), return a typed result.

```ts
export type VouchActionResult =
  | { ok: true }
  | { ok: false; message: string; kind?: "exists" | "gone" | "top8_full" };

export async function createVouch(fd: FormData): Promise<VouchActionResult>;   // redirects to /<handle>?vouch=sent on success
export async function updateVouch(fd: FormData): Promise<VouchActionResult>;   // redirects to /<handle>?vouch=saved
export async function deleteVouch(input: { vouchId: string }): Promise<VouchActionResult>;
export async function saveTop8(input: Top8Op): Promise<VouchActionResult>;
export async function setVouchHidden(input: { vouchId: string; hidden: boolean }): Promise<VouchActionResult>;
```

Every action: `parsed = schema.safeParse(...)`; a failure, a null acting context (signed out, not onboarded) or a missing id returns the generic translated message with no database call (Req 21.4, 23.4). The author or subject id is only ever `ctx.acting.profileId` (Req 23.1, 23.2).

| Action | Database call | Notes |
|---|---|---|
| `createVouch` | `rpc("create_vouch", { p_author: acting, p_subject, p_body, p_audience, p_circle_ids })` | `p_circle_ids` is passed only for `circles` (the omit-not-null convention of Spec 04, because generated Args do not allow null). `23505 vouches_author_subject_key` gives `kind: "exists"` and the form shows a link to `/<handle>`. No message is sent to the subject: the Database trigger creates `vouch_received` (Req 3.8). |
| `updateVouch` | see "Edit order" below | |
| `deleteVouch` | `from("vouches").delete().eq("id", vouchId).eq("author_profile_id", acting).select("id")` | Zero rows gives `vouch.error.gone` (Req 4.6). The confirm dialog is the existing `ConfirmDialog` in the client (Req 4.5). Other positions keep their stored numbers (Req 7.3). |
| `saveTop8` | `rpc("set_top8", { p_author: acting, p_vouch_ids: list })` once | See section 4. |
| `setVouchHidden` | `from("vouches").update({ hidden_by_subject }).eq("id", vouchId).eq("subject_profile_id", acting).select("id")` | Updates nothing else (Req 9.3). Zero rows gives `vouch.error.gone`. No notification, no message to the author (Req 9.5). |

After each write, `revalidatePath("/vouches")` and `revalidatePath("/", "layout")` (the profile pages show the vouch), on success and on a failure that may have changed state (Req 3.7, 6.10).

**Edit order and failure handling (Req 4.1 to 4.4).** `updateVouch` loads the current vouch through `getVouchForEdit(vouchId, acting)` (granted columns, author scoped) and its audience through `item_audience`. Then:

1. If the normalised body differs: `from("vouches").update({ body }).eq("id", vouchId).eq("author_profile_id", acting).select("id")`. Top 8 position stays (resolved question 3). Zero rows gives `gone` and stops.
2. If the audience or the circle set differs (circle ids compared as sets): `rpc("set_item_audience", { p_item_id, p_audience, p_circle_ids })` with the full circle list.
3. If step 1 fails, step 2 is never attempted. If step 2 fails after step 1 succeeded, the action returns the mapped error. In both cases it calls `revalidatePath`, so the edit route re-reads the Database. `VouchForm` is keyed by a snapshot string (`body|audience|sorted circle ids` of the server values), so a changed snapshot remounts the form with what is now stored.
4. If nothing changed, no call is made and the action returns `{ ok: true }` (the redirect still happens).

The edit action sends no notification and no message to the subject (Req 4.8).

**Reading audience and circles for the form (Req 2.6, 26.2).** The edit route calls `item_audience(vouchId)` (author only, returns `audience` and circle ids, never names) and `listCircles(acting)` in parallel, then passes `circles: { id, label }[]` and `initial: { audience, circleIds }` to the form. The create route calls only `listCircles`. `label` is `private_name`, or `t("circles.allFollowers")` for `is_all_followers`. The Written_Tab calls `item_audience` once per featured vouch (at most 8 calls, `Promise.all`) and keeps only `audience !== "public"` as a boolean `narrowed` in the row model. This stays within a reasonable call count, so no batch function is proposed (Req 26.2).

### 4. Top8_Logic and the Top 8 save (Req 6, 7)

`src/features/vouches/top8-logic.ts` is pure (no Supabase, Next.js or React import). Lists are ordered arrays of vouch ids. No function mutates its input.

```ts
export const TOP8_MAX = 8;
export type Top8Refusal = "full" | "duplicate" | "not_featured";
export type Top8Result = { ok: true; ids: string[] } | { ok: false; refusal: Top8Refusal };

export function feature(ids: readonly string[], id: string): Top8Result;          // append; full at 8, duplicate if present
export function unfeature(ids: readonly string[], id: string): Top8Result;        // idempotent: absent id returns the list unchanged
export function moveUp(ids: readonly string[], id: string): Top8Result;           // first position: unchanged; absent: not_featured
export function moveDown(ids: readonly string[], id: string): Top8Result;         // last position: unchanged; absent: not_featured
export function swap(ids: readonly string[], outId: string, inId: string): Top8Result; // inId takes outId's index
export function validateList(ids: readonly string[]): Top8Result;                  // at most 8, no duplicates
```

`swap` refuses `not_featured` if `outId` is absent and `duplicate` if `inId` is already present or equals `outId`. Gap handling: the list passed in is the featured vouches ordered by `top8_position`, ignoring the numbers themselves. A gap left by a delete is closed by the next `set_top8`, which renumbers from 1 (Req 7.3).

**`saveTop8` flow.**

1. `top8OpSchema.safeParse(input)`; acting from the helper.
2. `getFeaturedIds(acting)`: `select id, top8_position` from `vouches` filtered to the author and `top8_position is not null`, ordered by position (Vouch_Queries).
3. Apply the operation with Top8_Logic. A refusal returns `{ ok: false, message, kind }` with `vouch.error.top8Full` for `full`, `vouch.error.top8Changed` for `duplicate` and `not_featured`. No Database write happens.
4. `top8ListSchema.safeParse(ids)` (at most 8, no duplicates). A failure is a bug, so it returns the generic message.
5. One `rpc("set_top8", { p_author: acting, p_vouch_ids: ids })`. Any Database error is mapped. `revalidatePath("/vouches")` runs whether it succeeded or failed.

Because the action recomputes the list from the Database, the app never sends a list of more than eight ids or one with a duplicate (Property 4).

**Screens.** `written-list.tsx` is a client component (props: serialisable `WrittenRowModel[]`, `lang`). Native `<button>` elements: Feature, Unfeature, Move up, Move down, Edit (link), and, on a non featured vouch when the list is full, "Replace in my Top 8" as a `<details>` holding a native `<select>` of the featured vouches and a confirm button that posts `swap`. Move up is `disabled` on the first featured row and Move down on the last. Every button has an `aria-label` made from the action and the subject's name (a string with the name appended, from `vouch.aria.*` keys plus the name). Results show in one `<p role="status">` or `<p role="alert">` above the list. `"N of 8 featured"` is `vouch.written.count` with the number spliced in by `fill` (see Strings).

### 5. Error_Map (Req 3.5, 3.6)

```ts
export type ErrorScope = "relationship" | "vouch";
export function mapDbError(error: DbError, scope: ErrorScope = "relationship"): DbErrorResult;
```

For `scope === "vouch"` a small `VOUCH_OVERRIDES` table is searched first (only `PT403 acting.not_allowed` to `vouch.error.notAllowed`), then the shared `ROWS`. The default scope keeps every existing call (relationships, circles, business, search, view-as) unchanged. New rows in `ROWS`:

| Code | Text | Key |
|---|---|---|
| `PT422` | `vouch.self`, `vouch.managed_page`, `vouch.business_to_person`, `vouch.not_eligible` | `vouch.error.notAllowed` |
| `PT403` | `vouch.author_only`, `vouch.subject_only` | `vouch.error.notAllowed` |
| `23505` | `vouches_author_subject_key` | `vouch.error.exists` |
| `23514` | `vouches_body_length` | `vouch.error.bodyLength` |
| `PT422` | `content.circles_required` | `vouch.error.circlesRequired` |
| `PT422` | `audience.circle_not_owned` | `vouch.error.gone` |
| `PT404` | `content.not_found` | `vouch.error.gone` |
| `PT422` | `vouch.top8_full` | `vouch.error.top8Full` |
| `PT422`, `23505` | `vouch.top8_duplicate`, `vouch.top8_not_author`, `vouches_top8_uq` | `vouch.error.top8Changed` |

Not mapped on purpose: `vouch.immutable` (the App never changes author or subject) and `vouches_audience_allowed` (Zod already limits the audience). Both fall to `error.generic`. `errors.test.ts` checks every row against both catalogues, an unknown code, and the scope behaviour of `acting.not_allowed`.

### 6. Reads: Vouch_Queries (Req 5, 8, 10)

`src/features/vouches/queries.ts` (`server-only`) is the only module that reads the `vouches` table for the screens and the button. It selects granted columns only and never `audience`, `hidden_by_subject` or `updated_at`.

```ts
export type WrittenVouch  = { id: string; subjectId: string; body: string; position: number | null; createdAt: string };
export type ReceivedVouch = { id: string; authorId: string; body: string; hidden: boolean; createdAt: string };

export async function getWrittenVouches(authorId: string): Promise<WrittenVouch[]>;   // select id, subject_profile_id, body, top8_position, created_at where author = acting
export async function getFeaturedIds(authorId: string): Promise<string[]>;            // ordered by top8_position
export async function getVouchForEdit(vouchId: string, authorId: string): Promise<WrittenVouch | null>;
export async function findMyVouchAbout(authorId: string, subjectId: string): Promise<string | null>;
export async function getVouchAudience(vouchId: string): Promise<{ audience: Audience; circleIds: string[] } | null>; // rpc item_audience
export async function getReceivedVouches(subjectId: string): Promise<ReceivedVouch[]>; // rpc my_received_vouches, newest first
export async function getVouchState(viewer, page, rel): Promise<{ state: VouchState; vouchId: string | null }>;
```

Reads throw on a Database error, and the route catches it, logs `logDbError("vouches.<scope>", e)` and shows the translated error state with a retry link (Req 5.7). `hidden` exists only in `ReceivedVouch`, which only the Received_Tab receives (Req 10.1, 10.2).

### 7. Rows become sections (Req 11 to 14)

**Card_Profile_Helper.** `src/features/profiles/card-profiles.ts` (`server-only`):

```ts
export type CardProfile = { id: string; handle: string; displayName: string; dotColour: DotColour };

export async function getCardProfiles(ids: readonly string[]): Promise<Map<string, CardProfile>>;
```

One query, `from("profiles").select("id, handle, display_name, dot_colour").in("id", [...ids])` (public columns only). A failed read logs the code and returns an empty map, so a card shows the placeholder name and still renders (Req 11.7, 12.8). It replaces `getDisplayNames`, which is deleted along with its use in `view-as/page.tsx`. `shortcut: .in() puts the ids in the URL (about 150 uuids); chunk the ids if one page can pass that.` The Vouches_Screen also uses it for subject and author names.

**Page rows.** `src/features/profiles/page-rows.ts` (`server-only`) is the only caller of `page_items`:

```ts
export async function getPageRows(ownerId: string, viewerId: string | null):
  Promise<{ ok: true; rows: ViewAsRow[] } | { ok: false }>;
// shortcut: generated Args types the viewer as string; the function accepts null for a signed out visitor.
```

It calls `rpc("page_items", { p_owner, p_viewer: viewerId as string })` through the session client. `ViewAsRow` is reused (type only import from `view-as/types`). An error logs `logDbError("profile.rows", error)` and returns `{ ok: false }`.

**The profile page.** In order:

1. `normaliseHandle`, `getPublicProfile`, `notFound()` as today.
2. `const prefetch = isPrefetchRequest(await headers())`, using the existing pure function from `features/search/decision` (no imports of its own). A prefetch renders the header, the button state and links, and no vouch sections, and skips `getPageRows` and `findMyVouchAbout`.
3. `viewerId = viewer.kind === "onboarded" ? viewer.actingId : null`, taken from the same `getActingContext()` result the page already uses. Never from a parameter or header (Req 11.2).
4. In parallel: `getPageRows(profile.id, viewerId)` and `getVouchState(viewer, page, rel)`.
5. `groupRows(rows)`, ids of `author_profile_id` and `subject_profile_id` from the `top8` and `received` rows, `getCardProfiles(ids)`.
6. Render `<PublicProfile ... vouch={{ state, vouchId }}>` with `<SectionList>` as children. A `?vouch=sent|saved` query (`z.enum(...).catch(undefined)`) shows one translated `<p role="status">` confirmation. If `getPageRows` fails, the page shows the header and the translated generic error line in place of the sections (Req 11.8).

The page never calls `can_view` or `story_label`, never reads `vouches` or `content_items`, and passes `content` rows nowhere: `SectionList` receives `sections={["top8", "received"]}` (Req 11.3 to 11.5). The page drops nothing and reorders nothing.

**RendererProps (additive, decision 011).**

```ts
export type RendererProps = {
  row: ViewAsRow; lang: Lang; authorName: string | null; subjectName: string | null;
  author?: CardProfile | null;   // new, optional
  subject?: CardProfile | null;  // new, optional
};
export const RENDERERS: Registry = { top8: Top8Card, received: EndorsementCard };
```

`GenericCard` and `lookupRenderer` are unchanged and still serve `writing`, `gallery`, `status` and `story` (Req 12.1, 12.5).

**View models** (`view-models.ts`, pure):

```ts
export type Top8CardModel = {
  href: string | null;                 // `/${encodeURIComponent(handle)}`, null when the handle is unknown
  name: string | null; handle: string | null; dotColour: DotColour | null;
  excerpt: string | null;              // excerptOf(row), 140 code points, the existing pure function
};
export type EndorsementCardModel = Omit<Top8CardModel, "excerpt"> & { text: string };  // full body
export function toTop8Card(row: ViewAsRow, subject: CardProfile | null): Top8CardModel;
export function toEndorsementCard(row: ViewAsRow, author: CardProfile | null): EndorsementCardModel;
```

`Top8Card` and `EndorsementCard` are pure display components. The name is the one link (stretched `::after` layer, as the search card), `prefetch={false}`, `InitialsAvatar` when a profile is known, `<p className="whitespace-pre-line break-words">` for the text, and `t("viewAs.card.unknownName")` when the name is missing. They take no `audience`, `hidden` or circle field. They import no Server_Action, client, `admin` or `features/circles` (Req 12.4, 13.6).

**SectionList** (`view-as/section-list.tsx`) keeps the preview's behaviour by default and gains explicit props:

```ts
type Props = {
  groups: SectionGroups;
  profiles: ReadonlyMap<string, CardProfile>;        // replaces `names`; the list fills authorName, subjectName, author, subject
  lang: Lang;
  sections: readonly ("content" | "top8" | "received" | "other")[];  // preview: all four; page: top8, received
  showEmpty: boolean;                                // preview true: translated empty line; page false: no frame
  headings?: Partial<Record<"top8" | "received", StringKey>>;       // page: person or business Top 8 heading
  top8Prompt?: ReactNode;                            // Owner_Prompt, shown in the Top 8 position when that section is empty
};
export const ENDORSEMENTS_VISIBLE = 6;
```

- A section with no rows renders nothing when `showEmpty` is false, except the Top 8 section when `top8Prompt` is given: then it renders the heading and the prompt (Req 14.1 to 14.4).
- The page passes `headings = { top8: profile.type === "business" ? "vouch.section.top8Business" : "vouch.section.top8", received: "vouch.section.received" }` and `top8Prompt` only when `viewerId === profile.id` (Req 14.3 to 14.5). The preview passes no `headings` and keeps its `viewAs.section.*` strings.
- The `received` section shows the first `ENDORSEMENTS_VISIBLE` rows in the list and the rest inside `<details><summary>{t("vouch.showAll")}</summary>…</details>`, no route, no JavaScript (Req 14.7). Both the page and the preview pass through this one rule, so they cannot drift (Req 13.1). This is a small change to the Spec 03 preview (it collapsed nothing before) and is listed under Risks.
- The Top 8 renders as a plain `<ul>` of the returned rows, with no empty slot and no count of hidden rows (Req 14.6).

**Preview change.** `view-as/page.tsx` calls `getCardProfiles(ids)` instead of `getDisplayNames`, passes `profiles`, `sections={["content","top8","received","other"]}` and `showEmpty` to the same `SectionList`. Its route, `view_as` call and silence rules are unchanged. `section-list.test.ts` and `generic-card` tests change `names` to `profiles`.

**One component, proved by a test (Req 13.4).** `section-list.shared.test.ts` reads `src/app/(public)/[handle]/page.tsx` and `src/app/(app)/view-as/page.tsx` and asserts both contain the import `from "@/features/view-as/section-list"` and no other file under `src/` defines an export named `SectionList`. A second assertion reads `registry.ts` and checks that `RENDERERS` has the keys `top8` and `received`.

**Search_Trust line (Req 16).** `result-card.tsx` renders, when `searchTrust > 0`, one `<p className="text-sm text-muted-foreground">`: `t("search.card.trust.one")` for 1, else `fill(t("search.card.trust.many"), n)`. `result-view-model.ts` already carries `searchTrust`. Decision 016 is not edited; decision 021 records the change.

**Nav link.** `(app)/layout.tsx` NAV gets `{ key: "nav.vouches", href: "/vouches" }` after Circles. `isCurrent(pathname, "/vouches")` already covers `/vouches/new` and `/vouches/<id>/edit`, since the test is `path === p || path.startsWith(p + "/")`.

### 8. Caching and prefetch (Req 15)

**Today.** `proxy.ts` sets `private, no-store` for `isAppRoute(pathname) || isSearchPath(pathname) || (data?.claims && isProfilePath(pathname))`. A signed out profile response has no marker, and the existing test `adds no no-store header for a signed out profile request` pins that.

**Change.**

```ts
const APP_ROUTES = [..., "/view-as", "/vouches"];
// final condition:
if (isAppRoute(pathname) || isSearchPath(pathname) || isProfilePath(pathname)) {
  response.headers.set("Cache-Control", "private, no-store");
}
```

The session claims no longer matter for the header, and `proxy.test.ts` flips that one test to expect `private, no-store` for signed out `/amina`. A missing handle (`/missinghandle`) and a reserved handle (`/admin`) fit the same path shape, so both get the same header as a real profile (Req 11.9). `isProfilePath` also matches `/privacy`, `/terms` and `/offline`, which now get the header signed out. They are small static pages and signed in visitors already got it; the existing `sw-cache.spec.ts` confirms `/offline` is still precached.

**Matcher.** The matcher keeps `missing: [next-router-prefetch, purpose=prefetch]`, so a prefetch skips the proxy and gets no header from it. Defence: (a) the cards, the Vouch_Button and the nav use `prefetch={false}`; (b) the profile page itself checks `isPrefetchRequest(await headers())` and renders no vouch rows (section 7).

**Service worker.** `NETWORK_ONLY_PREFIXES` gets `"/vouches"` (prefix test `p` or `p + "/"`, so `/vouchesx` is not matched). The profile page is already network only because every runtime rule is NetworkOnly.

**Testing a prefetch.**

- Unit (`proxy.test.ts`): `unstable_doesMiddlewareMatch` from `next/experimental/testing/server` (present in Next 16.4.6) with the exported `config`: `/amina` matches with no headers, does not match with header `next-router-prefetch: 1`, does not match with `purpose: prefetch`, does not match `/_next/static/x`.
- Playwright (`vouches.spec.ts`, 360 and 1440 px, where the demo cast exists): `request.get("/amina")` with no extra headers returns HTML containing Brian's public vouch text `Amina rebuilt my eating habits` (an Endorsement on `/amina`, the control), and not the `connections` vouch text `Brian explains money clearly` (Amina's Top 8 entry that a stranger must not see). Then the same URL with headers `{ "next-router-prefetch": "1" }`, again with `{ purpose: "prefetch" }`, and with `{ rsc: "1", "next-router-prefetch": "1" }` (the shape the router sends), asserts the body of each contains none of the vouch texts. The control request makes the check non vacuous. If the cast is absent the test skips and records the reason (Req 30.3, 30.8). The developer confirms the status of the prefetch responses on the first run.
- Playwright: `/vouches` signed out redirects to `/sign-in?next=%2Fvouches` with `Cache-Control` holding `private` and `no-store`; a signed out profile response carries both; after visiting `/vouches` and `/amina` no Cache Storage entry has either path (Req 30.1, 30.2, 30.4).
- Playwright: `/missinghandle` and `/admin` give the same status, headers and `main` text (Req 30.5).

### 9. The two migrations (Req 18)

**9.1 `reserve_vouches_handle`.** Created with `supabase migration new reserve_vouches_handle`. Content, in the exact form `reserved-handles.test.ts` parses:

```sql
insert into public.reserved_handles (word) values ('vouches');
```

Test changes: `01_schema.test.sql` adds `'vouches'` to the `set_eq` array and updates the description to 34 words (plan unchanged, still one check). `17_terms_acceptances.test.sql` adds `'vouches'` to the `unnest(array[...])` of 12 words, so the plan rises from 30 to 31. `03_handles_profiles.test.sql` pins no word count (checked: its plan is 138 and its reserved checks use fixed samples). `docs/DATABASE.md` changes "33 words" to "34 words". No existing profile has the handle `vouches` (the developer checks `select 1 from profiles where handle = 'vouches'` before applying, because a trigger only blocks new handles).

**9.2 `revoke_vouches_updated_at_select`.** Created with `supabase migration new revoke_vouches_updated_at_select`:

```sql
revoke select (updated_at) on table public.vouches from anon, authenticated;
```

The form is correct because migration `20261126002318` does `revoke all on table public.vouches from anon, authenticated` and then `grant select (id, author_profile_id, subject_profile_id, body, top8_position, created_at, updated_at) ...`. There is no table level select privilege, so removing the column privilege leaves the six other columns granted. The `vouches_set_updated_at` trigger assigns `new.updated_at` in a BEFORE UPDATE trigger, which needs no column privilege (`updated_at` was never in the update grant either), so writes keep working. The pgTAP test proves it. Nothing else changes: no policy, guard, function or trigger.

**Evidence of the leak (Fact 9, recorded in `docs/reviews/05-privacy-review.md`).** (a) `anon` and `authenticated` hold column select on `vouches.updated_at`. (b) `vouches_set_updated_at` is an unconditional BEFORE UPDATE trigger, so a subject hiding a vouch moves `updated_at`. (c) A probe in a transaction that rolled back (a DO block that toggled `hidden_by_subject` on one vouch, then raised) moved `updated_at` from 2026-12-02 08:00:10 to 09:57:55, and a follow up read showed no vouch row touched. An author selecting `updated_at` of an own vouch can therefore detect a hide. Severity High for the silence promise.

**Before applying (Req 18.4, 18.5, 18.15).** The developer searches `src/`, `supabase/tests/`, `supabase/seed/` and `tests/` again for any select of `vouches.updated_at` (today: none, and `grep` of the four trees found nothing), writes the file, and **describes it to Dominic in the chat and waits for his go-ahead** before applying: what it revokes, what it keeps, how it is tested, and the rollback below. Then `apply_migration` (or `supabase db push --linked`), `supabase migration fetch --yes`, advisors, and types (expected no diff).

**Rollback by a new forward migration** (never edit the applied one): `grant select (updated_at) on table public.vouches to anon, authenticated;`.

**pgTAP: `supabase/tests/21_vouches_updated_at.test.sql`.** Number 21 is next free (the last file is `20_circle_silence.test.sql`). It runs in `begin; ... rollback;`, with fixtures in the style of `20_circle_silence.test.sql` (two persons, an accepted connection, one vouch from the author to the subject, `set_config('request.jwt.claims', ...)`, `set local role authenticated`). Checks (plan about 14):

| Check | How |
|---|---|
| `anon` and `authenticated` lack the privilege | `has_column_privilege('anon', 'public.vouches', 'updated_at', 'select')` is false, same for `authenticated` |
| The six other columns are still selectable | `has_column_privilege` true for `id, author_profile_id, subject_profile_id, body, top8_position, created_at`, and `hidden_by_subject` and `audience` still false |
| The author cannot read it | as the author: `throws_ok('select updated_at from public.vouches where id = ...', '42501')` |
| The subject cannot read it | as the subject, same |
| Granted columns still read | as the author: `select id, body, top8_position, created_at` returns the row |
| Hide still works | as the subject: `update public.vouches set hidden_by_subject = true where id = ...` lives |
| Author edits still work | as the author: update `body`; `set_item_audience`; `set_top8` all live |
| The trigger still maintains the column | as `postgres` (owner), set `updated_at` to a past time, update the row, assert `updated_at` moved (read as owner) |
| No data left | the file ends with `rollback;` |

Property tests are not required (a column privilege is not a policy, guard or function; Req 18.13, 29).

### 10. The `vouch_received` notification check (Req 24)

A one off script, run with `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1`, read from `.env.local` without printing it, entirely inside `begin; ... rollback;`. Its output goes into `docs/reviews/05-privacy-review.md`; it is not a committed test (Req 29.2: no pgTAP for a migration that is not added).

1. As `postgres`: read `pg_get_functiondef` of `private.vouches_after_insert` and `private.notify`, and the `notifications` policies and column grants.
2. Insert fixtures with fixed uuids: three `auth.users`, three persons, accepted connections author to each of two subjects, one circle owned by the author with one member.
3. As the author (`set_config('request.jwt.claims', ...)` and `set local role authenticated`), call `create_vouch` three times: audience `public` about subject A, `connections` about subject B, `circles` (with the circle id) about subject C. Each creates a row.
4. As `postgres`: `select recipient_profile_id, type, actor_profile_id, reference_id, data from public.notifications where type = 'vouch_received'`. Assert (visibly, with `select ... = ...` booleans): exactly three rows; every `reference_id` is the vouch id; `data` has exactly the keys `actor_handle`, `actor_display_name`, `actor_type` (`jsonb_object_keys`); `data::text` contains no part of any vouch body, no audience word as a value, and no circle uuid; the `circles` vouch also created its notification, and the recipient can read the vouch (`can_view` as the subject returns true, decision NQ-1).
5. `rollback;`, then `select count(*) from public.vouches where author_profile_id = '<fixture>'` in a new transaction returns 0.

If a finding appears, the developer asks Dominic before any migration (Req 24.5).

### 11. Silence: scan and column checks (Req 10, 25, 28)

**`silence.test.ts`** (`src/features/vouches/silence.test.ts`) copies the helpers of `view-as/silence.test.ts` (`sourceFiles`, `scan(src, rel)`, `describe` of "rules fire on bad input" and "real files"). It scans the non test files of `src/features/vouches/`, `src/app/(app)/vouches/`, and the changed profile page files (`src/app/(public)/[handle]/page.tsx`, `src/features/profiles/page-rows.ts`, `card-profiles.ts`). Rules, each with a "fires" case and an "allows" case:

| Rule | Fails when |
|---|---|
| `vouches` table named | `from("vouches")` appears outside `queries.ts` and `actions.ts`; any `from("vouches"` or `from("content_items"` in a page, component or `section-list.tsx` |
| forbidden columns | a `.select("...")` string that contains `audience`, `hidden_by_subject` or `updated_at` |
| hidden flag | the word `hidden_by_subject` outside `queries.ts` (rpc row mapping) and `actions.ts` (the update); the word `hidden` in any view model or component except `received-list.tsx` and `ReceivedVouch` |
| visibility | `can_view` or `story_label` anywhere; `page_items` anywhere except `src/features/profiles/page-rows.ts` |
| keys and secrets | an import of `supabase/admin`; `NEXT_PUBLIC_` |
| rendering and logs | `dangerouslySetInnerHTML`; a `console` call mentioning `body`, `audience`, `circle`, `text` or `.message` |
| circles | any `features/circles` import under `src/features/vouches/`; a `private_name` or `member_label` in a file the profile page imports |
| renderers | `top8-card.tsx`, `endorsement-card.tsx`, `section-list.tsx` import a Server_Action (`/actions`), `supabase`, `relationship-button` or `admin` |

The existing `view-as/silence.test.ts` is not edited. The two new renderers live in `features/vouches/`, so they are outside its scan, and the registry only imports them; the preview scan still passes as is (Req 28.7). Note: Requirement 28.4 says the `page_items` exception covers "the profile page and the Preview_Screen query". The Preview_Screen calls `view_as`, not `page_items`, and the view-as scan bans the word, so the design allows `page_items` in one file only.

**Column exposure checks (Req 25.4).** The same script style as section 10, in a rolled back transaction with two fixture persons and one vouch: as the author, `select audience from vouches` and `select hidden_by_subject from vouches` must raise `42501`; as the subject, the same two plus `select * from item_circles` returns zero rows; after the Updated_At_Migration, both roles raise `42501` for `select updated_at`. The results go into the privacy review, which also notes that `content_items.updated_at` is selectable but has no hidden flag (out of scope, Req 25.5).

### 12. Strings (Req 20)

New flat keys in `en.ts` and `sw.ts`, same set in both, read through `t()`. There is no placeholder syntax in `t()`. Counts use one helper, `fill(text, n)` (`text.replace("{n}", String(n))`) in `src/lib/i18n/fill.ts`, with a unit test. Swahili uses "thibitisha" and "uthibitisho" as the existing `viewAs.type.*` strings do. **All Swahili below is a draft that needs Dominic's review**; the second native speaker check in `docs/LEGAL.md` stays open.

| Key | English | Swahili (draft) |
|---|---|---|
| `nav.vouches` | Vouches | Uthibitisho |
| `vouch.button.signIn` | Sign in to vouch | Ingia ili kuthibitisha |
| `vouch.button.vouch` | Vouch | Thibitisha |
| `vouch.button.edit` | Edit your vouch | Hariri uthibitisho wako |
| `vouch.form.titleNew` | Vouch for | Mthibitishie |
| `vouch.form.titleEdit` | Edit your vouch for | Hariri uthibitisho wako kwa |
| `vouch.form.bodyLabel` | What would you say about them? | Ungesema nini kuwahusu? |
| `vouch.form.counter` | {n} of 500 | {n} kati ya 500 |
| `vouch.form.audienceLegend` | Who can see this vouch | Nani anaweza kuona uthibitisho huu |
| `vouch.form.public` | Everyone | Kila mtu |
| `vouch.form.connections` | My connections | Miunganisho yangu |
| `vouch.form.circles` | Chosen circles | Miduara niliyochagua |
| `vouch.form.searchNote` | A public vouch that you feature in your Top 8 also helps this page in search. | Uthibitisho wa wazi unaouweka kwenye Top 8 yako pia husaidia ukurasa huu kutafutwa. |
| `vouch.form.noCircles` | You have no circles yet. | Bado huna miduara. |
| `vouch.form.createCircle` | Create a circle | Unda mduara |
| `vouch.form.send` | Send | Tuma |
| `vouch.form.save` | Save | Hifadhi |
| `vouch.form.delete` | Delete this vouch | Futa uthibitisho huu |
| `vouch.form.deleteConfirm` | Delete this vouch? This cannot be undone. | Kufuta uthibitisho huu? Hili haliwezi kutenduliwa. |
| `vouch.notice.sent` | Your vouch was sent. | Uthibitisho wako umetumwa. |
| `vouch.notice.saved` | Your vouch was saved. | Uthibitisho wako umehifadhiwa. |
| `vouch.notice.deleted` | Your vouch was deleted. | Uthibitisho wako umefutwa. |
| `vouch.tab.written` | Vouches I wrote | Nilizoandika |
| `vouch.tab.received` | Vouches about me | Zinazonihusu |
| `vouch.tabs.label` | Vouches | Uthibitisho |
| `vouch.written.empty` | You have not vouched for anyone yet. Vouch for someone you are connected with. | Bado hujamthibitishia mtu yeyote. Mthibitishie mtu uliyeunganishwa naye. |
| `vouch.written.count` | {n} of 8 featured | {n} kati ya 8 zimewekwa |
| `vouch.written.featured` | In your Top 8 | Kwenye Top 8 yako |
| `vouch.written.position` | Position | Nafasi |
| `vouch.written.narrowNote` | Still shown to the people who can see it, but only public vouches count toward search ranking. | Bado huonekana kwa wanaoweza kuuona, lakini ni uthibitisho wa wazi tu unaohesabiwa kwenye cheo cha utafutaji. |
| `vouch.action.feature` | Feature | Weka kwenye Top 8 |
| `vouch.action.unfeature` | Remove from Top 8 | Ondoa kwenye Top 8 |
| `vouch.action.up` | Move up | Pandisha |
| `vouch.action.down` | Move down | Shusha |
| `vouch.action.replace` | Replace in my Top 8 | Badilisha kwenye Top 8 yangu |
| `vouch.action.replaceWhich` | Which one should it replace? | Ibadilishe ipi? |
| `vouch.action.edit` | Edit | Hariri |
| `vouch.aria.feature` | Feature vouch for | Weka kwenye Top 8 uthibitisho kwa |
| `vouch.aria.unfeature` | Remove from Top 8 the vouch for | Ondoa kwenye Top 8 uthibitisho kwa |
| `vouch.aria.up` | Move up the vouch for | Pandisha uthibitisho kwa |
| `vouch.aria.down` | Move down the vouch for | Shusha uthibitisho kwa |
| `vouch.aria.replace` | Replace a featured vouch with the one for | Badilisha uthibitisho ulioweka na ule wa |
| `vouch.received.empty` | Nobody has vouched for you yet. | Bado hakuna aliyekuthibitishia. |
| `vouch.received.note` | Hiding a vouch removes it from your own page only. The person who wrote it is not told. | Kuficha uthibitisho huuondoa kwenye ukurasa wako tu. Aliyeuandika hajulishwi. |
| `vouch.received.hide` | Hide from my page | Ficha kwenye ukurasa wangu |
| `vouch.received.show` | Show again | Onyesha tena |
| `vouch.received.hiddenState` | Hidden from your page | Umefichwa kwenye ukurasa wako |
| `vouch.section.top8` | Top 8 | Top 8 |
| `vouch.section.top8Business` | Trusted partners | Washirika wanaoaminika |
| `vouch.section.received` | Endorsements | Uthibitisho uliopokelewa |
| `vouch.showAll` | Show all | Onyesha zote |
| `vouch.prompt.person` | Vouch for people you trust to build your Top 8 | Wathibitishie watu unaowaamini ili ujenge Top 8 yako |
| `vouch.prompt.business` | Vouch for partners you trust to build your trusted partners | Wathibitishie washirika unaowaamini ili ujenge washirika wako wanaoaminika |
| `vouch.loading` | Loading your vouches | Inapakia uthibitisho wako |
| `vouch.error.load` | We could not load your vouches. | Hatukuweza kupakia uthibitisho wako. |
| `vouch.error.notAllowed` | You can't vouch for this page. | Huwezi kuthibitisha ukurasa huu. |
| `vouch.error.exists` | You already vouched for this page. | Tayari umeshathibitisha ukurasa huu. |
| `vouch.error.bodyLength` | Write between 1 and 500 characters. | Andika herufi 1 hadi 500. |
| `vouch.error.circlesRequired` | Choose at least one circle. | Chagua angalau mduara mmoja. |
| `vouch.error.gone` | That vouch is no longer available. | Uthibitisho huo haupatikani tena. |
| `vouch.error.top8Full` | Your Top 8 is full. Replace one to add another. | Top 8 yako imejaa. Badilisha mmoja ili kuongeza mwingine. |
| `vouch.error.top8Changed` | Your Top 8 changed. Reload and try again. | Top 8 yako imebadilika. Pakia upya ujaribu tena. |
| `search.card.trust.one` | Vouched for by 1 person | Uthibitisho kutoka kwa mtu 1 |
| `search.card.trust.many` | Vouched for by {n} people | Uthibitisho kutoka kwa watu {n} |

Reused: `common.save`, `common.cancel`, `common.confirm`, `error.generic`, `error.retry`, `viewAs.card.unknownName`, `circles.allFollowers`. The page `<title>` is the static `"Pavio"` with `robots: { index: false, follow: false }` on every `/vouches` page (Req 19.4). The pull request lists every new Swahili string with its key (Req 20.4).

## Data Models

No table, column, policy or function is added. The objects used, with the facts that matter here:

| Object | Used for | Notes |
|---|---|---|
| `vouches` columns `id, author_profile_id, subject_profile_id, body, top8_position, created_at` | Vouch_Queries, `.eq` filters, `.update` filters | `updated_at` leaves this list with the revoke. `audience` and `hidden_by_subject` were never granted for select. |
| `create_vouch(p_author, p_subject, p_body, p_audience, p_circle_ids)` | create | Returns the new id. `vouch_received` notification created by `vouches_after_insert`. |
| `set_item_audience(p_item_id, p_audience, p_circle_ids)` | edit audience | A missing or foreign item gives `PT404 content.not_found`. |
| `item_audience(p_item_id)` | author's audience and circle ids | Returns no row unless the caller acts as the author. |
| `set_top8(p_author, p_vouch_ids)` | Top 8 | At most 8, no duplicates, author's own vouches, deferred unique positions, renumbers from 1. |
| `my_received_vouches(p_subject)` | Received_Tab | Includes hidden vouches, no audience. |
| `page_items(p_owner, p_viewer)` | profile page | A `top8` row carries `audience` only when viewer = owner. A `received` row never does. Hidden vouches are left out of `received` and stay in `top8`. An untrusted viewer id becomes null inside the function. |
| `search_directory(...).search_trust` | search card | Counts featured public vouches, hidden or not (NQ-2, NQ-4). |

Types. `ViewAsRow` (existing) is reused for page rows. `WrittenVouch`, `ReceivedVouch`, `Top8Op` and the card models are defined in `src/features/vouches/`. The generated types give `page_items` Args `p_viewer: string` and non null Returns, so `getPageRows` uses the same one marked cast as `getViewAsRows`. The two migrations change no generated type.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

No fast-check test is written, no file is added to `tests/property/`, and no file of the Property_Suite is run (Req 29.1). The five properties below are real invariants of this spec. Each is proven by example based Vitest tests over hand written tables, by the source scan, by a pgTAP check, or by Playwright, as named.

Prework reflection: the table driven criteria (the nine button rows, the Error_Map rows, the strings) are decision tables, not open input spaces, so they stay example tests. Three candidate properties were merged: "the page shows no `content` row", "no empty frame" and "no count of hidden rows" are all consequences of Property 1; "the author never sees the hidden flag" and "no `updated_at`" are one property (Property 2); "a Top 8 list never exceeds 8" and "never has duplicates" are one (Property 4).

### Property 1: The page renders exactly the rows `page_items` returned, in order

*For any* list of `ViewAsRow`s, including none, rows of every `section` value, a `received` list longer than 6, and rows with a missing or unknown author or subject, the profile page markup contains one card for each `top8` and `received` row, in the order the Database returned them within each section, and contains no card, count, hint or placeholder for any other row. `content` and `other` rows produce nothing on the page. An empty `top8` or `received` section produces no heading or frame, except the Owner_Prompt for the owner viewing their own empty Top 8. Rows beyond the sixth `received` row sit inside one `<details>` and keep their order.

**Validates: Requirements 11.4, 11.5, 12.2, 12.3, 12.8, 14.1, 14.2, 14.6, 14.7**

*Tested by:* `section-list.test.ts` and `vouch-cards.test.ts` render `SectionList` with `renderToStaticMarkup` for tables of row lists (0, 1, 3, 6, 7, 12 `received` rows; `top8` of 0, 1, 8; a `content` row; an `other` row; missing profile map entries) and compare the order of the card links and texts with the input; `getPageRows` is tested with a mocked client to show it forwards rows untouched and passes `null` for a signed out viewer.

### Property 2: The hidden flag and `updated_at` never reach anyone but the subject, and `updated_at` reaches nobody

*For any* object, query or component that the Vouch_Author or any viewer other than the Vouch_Subject can receive (`WrittenRowModel`, `Top8CardModel`, `ViewAsRow` from `page_items`, the edit form props), the object has no field derived from `hidden_by_subject`, and no select list in `src/features/vouches/`, `profiles/page-rows.ts` or the vouch routes names `hidden_by_subject`, `audience` or `updated_at`. `hidden_by_subject` is read only through `my_received_vouches` for the Acting_Profile as subject. After the Updated_At_Migration, neither the author nor the subject can select `vouches.updated_at`.

**Validates: Requirements 8.3, 10.1, 10.2, 10.3, 18.8, 25.3, 25.4, 28.2**

*Tested by:* `silence.test.ts` (select strings and the word `hidden_by_subject` outside `queries.ts` and `actions.ts`); `view-models.test.ts` (key sets of each model contain no `hidden*` or `audience*` key); `queries.test.ts` with a mocked client (the `select` argument of every `vouches` read); `21_vouches_updated_at.test.sql` (privilege and role checks); the rolled back column checks of section 11.

### Property 3: No audience or circle reaches the subject or a card

*For any* Received_Vouch, Endorsement, Top 8 card or Received_Tab row, the data and the markup contain no `audience` value, no circle id and no circle name. Circle names and ids appear only in the author's own form, and only as props of `VouchForm`.

**Validates: Requirements 2.7, 8.3, 12.4**

*Tested by:* `view-models.test.ts` and `received-list.test.ts` (markup of rows with every audience contains no audience word as a value and no uuid other than the vouch id); `silence.test.ts` (no `private_name`, `member_label` or circle import outside the two form route files and `vouch-form.tsx`); the notification check of section 10 for the notice that the Database creates.

### Property 4: The App never sends a Top 8 list of more than eight ids or with a duplicate

*For any* current featured list of 0 to 8 ids and any operation (`feature`, `unfeature`, `up`, `down`, `swap`) on any id (present, absent, repeated), `Top8_Logic` returns either a refusal or a list with at most 8 unique ids, never changes its input, keeps the relative order of every id the operation did not name, and `saveTop8` calls `set_top8` zero or one time, and when it does the list passed satisfies `top8ListSchema`. A refusal causes no Database write.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.9**

*Tested by:* `top8-logic.test.ts` (tables over lists of length 0 to 8 for each operation, the first and last position, the ninth refused, a duplicate refused, an absent id, swap, input unchanged by comparing a frozen copy); `actions.test.ts` with a mocked client (the `rpc` spy receives exactly one call with the expected ordered list, or none after a refusal).

### Property 5: A prefetch response contains no vouch rows

*For any* profile path and any request that carries `next-router-prefetch` or `purpose: prefetch`, the page does not call `page_items` or `findMyVouchAbout` and the response body contains no vouch text. The proxy matcher does not run the proxy for such a request.

**Validates: Requirements 15.4, 30.8**

*Tested by:* `proxy.test.ts` (`unstable_doesMiddlewareMatch` with and without the two headers); a unit test of the page data function with a prefetch flag (mocked `getPageRows` is never called); Playwright with a control request (section 8).

## Error Handling

| Situation | Behaviour |
|---|---|
| Signed out opens `/vouches`, `/vouches/new`, `/vouches/<id>/edit` | Proxy redirects to `/sign-in?next=<path and query>`, response `private, no-store` (Req 2.2, 19.1). |
| `/vouches/new?to=` missing, malformed or unknown handle | `notFound()`, same 404 as a missing profile (Req 2.8). |
| `/vouches/<id>/edit` with a non uuid, a missing id, or another author's vouch | `notFound()`. The three look the same. |
| Create mode but the state is not `vouch`, or edit mode but not `edit` | Redirect to the Page_Profile with no message (Req 2.9). |
| Validation fails (empty, over 500, unknown audience, `circles` with no circle) | Typed result with a generic or field message from the shared schema. No Database call. |
| Signed out or not onboarded calls an action | Generic translated message, no Database call (Req 23.4). |
| `23505 vouches_author_subject_key` | `vouch.error.exists` and a link to `/<handle>`, where the button says "Edit your vouch". |
| `vouch.not_eligible`, `vouch.self`, `vouch.managed_page`, `vouch.business_to_person`, `author_only`, `subject_only` | `vouch.error.notAllowed`. |
| Edit: body saved, audience fails | Mapped error, no retry of either call, `revalidatePath`, the form remounts with the stored values. |
| Edit: body fails | Mapped error, audience never attempted. |
| Delete, hide or edit affects no row | `vouch.error.gone`. |
| Top 8 full, duplicate, vouch no longer featured | No write. `top8Full` or `top8Changed`, in the page. |
| `set_top8` error | Mapped message. The list reloads either way (Req 6.10, 6.11). |
| `page_items` error on the profile page | Header and button stay. One translated generic line replaces the sections. No database text (Req 11.8). |
| `getCardProfiles` fails or misses an id | Placeholder name, no link, text still shown (Req 12.8). |
| Vouches_Screen read fails | Translated error with a retry link to the same URL. Scope and code logged only (Req 5.7). |
| Prefetch request for a profile | Header and button only, no vouch sections, no Database read of vouches. |
| Unexpected throw | The existing `error.tsx` boundary. |

Raw database text, constraint names, ids and vouch text never reach a message or a log (Req 21.5, 22.2).

## Testing Strategy

No property based testing library is used and no `tests/property/` file is added or run (Req 29.1). The pre launch run of every property file is already a row in `docs/LEGAL.md`. Component tests are `.test.ts` files using `renderToStaticMarkup(createElement(...))` because the unit project includes only `src/**/*.test.ts`. The skipped property runs are recorded in `DEVLOG.md` and the pull request.

**Unit tests (Vitest, `npm test`), each next to its code (Req 27)**

| File | Cases |
|---|---|
| `button-state.test.ts` | One example per row 1 to 9, plus: managed page beats an existing vouch, existing vouch beats eligibility, pending connection gives `none`, business to person gives `none`, a person to a business with no follow gives `none`, incoming follow gives `none`. |
| `schema.test.ts` | Body of 0, 1, 500, 501 code points, an emoji as one, whitespace only, control characters stripped, `\r\n` to `\n`, newlines kept; each audience; `circles` with no circle id; `public` with circle ids ignored; non uuid ids; duplicate circle ids; `top8ListSchema` for 0, 8, 9 and a duplicate; `top8OpSchema` shapes; `readVouchForm` on a FormData. |
| `top8-logic.test.ts` | Property 4 tables. |
| `errors.test.ts` (edit) | Every row of section 5 maps to a key present in both catalogues; unknown code gives `error.generic`; `acting.not_allowed` gives `vouch.error.notAllowed` under `"vouch"` and `relationship.error.notAllowed` by default; existing rows unchanged. |
| `view-models.test.ts` | Top 8 and Endorsement models for a full name, missing name, missing handle, 600 code point body (excerpt cut), line breaks, text that looks like a link or HTML, every dot colour; Properties 2 and 3 key set checks. |
| `vouch-cards.test.ts`, `section-list.test.ts` (edit) | Property 1 tables; renderer lookup for `top8` and `received`, Generic_Card fallback for `writing`, `gallery`, `status`, `story`; owner prompt only when `top8Prompt` is given; heading override; `showEmpty`. |
| `section-list.shared.test.ts` | Both pages import the same `SectionList` (Req 13.4); `RENDERERS` keys. |
| `queries.test.ts`, `actions.test.ts` | Mocked client: select lists, author and subject filters, create call arguments, edit order and stop on first failure, delete and hide with zero rows, no call for a signed out context, `saveTop8` flow, `console` output holds only scope and code. |
| `card-profiles.test.ts`, `page-rows.test.ts` | One `.in` query on the four public columns; empty map on error; `null` viewer cast. |
| `fill.test.ts`, `i18n/index.test.ts` (existing) | Key parity, non empty values, `fill`. |
| `result-card.test.ts` (edit) | Trust line absent for 0, "1 person" for 1, `{n}` filled for 3, in both languages. |
| `proxy.test.ts` (edit) | `/vouches` and `/vouches/x` are app routes, `/vouchesx` is not; signed out `/vouches?tab=received` redirects with the exact `next`; signed out `/amina` now gets `private, no-store` (the old test flips); `unstable_doesMiddlewareMatch` cases. |
| `network-only.test.ts`, `robots.test.ts` (edit) | `/vouches` and `/vouches/<id>/edit` are network only, `/vouchesx` is not; robots lists the three entries, blocks `/vouches`, `/vouches?tab=received` and `/vouches/new`, leaves `/vouchesx` open; sitemap lists no `/vouches`. |
| `reserved-handles.test.ts` (existing) | Passes once the migration is applied; one assertion that `vouches` is among the routes it found (Req 19.5). |
| `silence.test.ts` | Section 11 rules, each with a bad input case and an allowed case. |

**pgTAP (only for the two migrations, Req 29.2).** `01_schema.test.sql` (set of 34), `17_terms_acceptances.test.sql` (plan 31), `21_vouches_updated_at.test.sql` (section 9.2). If the pooler circuit breaker trips, run the files in groups. No file leaves data behind. The Property_Suite is not run.

**Playwright (`tests/e2e/vouches.spec.ts`, 360 px and 1440 px, `E2E_PORT` if 3000 is busy).**

1. Signed out `/vouches` redirects to `/sign-in?next=%2Fvouches` with `Cache-Control` containing `private` and `no-store`.
2. A signed out `/amina` response carries `private, no-store`.
3. Where the cast is present: signed out `/amina` shows the Endorsements section with Brian's public text, shows Amina's Top 8 with the public Kahawa Corner entry, and shows neither `Brian explains money clearly` (connections) nor `Zawadi makes everyone look like themselves` (circles). Otherwise skip and record the reason.
4. After visiting `/vouches` and `/amina`, no Cache Storage entry holds either path.
5. A missing handle and a reserved handle give the same status, headers and `main` text; a profile with no visible vouches (`/otieno` signed out) renders no vouch heading.
6. The prefetch checks of section 8, with the control request.
7. A signed in flow is **skipped** unless Dominic answers the demo login question (Dominic_Steps 4). The seeded `@demo.pavio.world` emails cannot receive a magic link and the secret key may not be used outside `supabase/seed/`; the reason is recorded as in Specs 02 to 04.

**Checks (Req 31).** After each task run only that task's test file. At the end, once: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, then both advisors. The advisor result must equal the baseline: 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning, because neither migration adds a function. Then privacy-reviewer, security-reviewer and design-reviewer once (Req 34.3). The design review screenshots (Req 34.4) are the form, the Vouches_Screen with featured and not featured vouches, a Top 8 and an Endorsements section on a profile page, the owner and stranger empty states, and the Preview_Screen of the same page, in light and dark mode at 360 px and 1440 px.

## Dominic_Steps (Req 32)

The design stops here and asks. It does not touch `supabase/seed/` and runs no seed. Order of surfacing (Req 32.4): the demo vouch gaps first, then the demo login question.

**What the cast already has** (`supabase/seed/cast.ts`, `VOUCHES`, checked):

| Need | Present? | Where |
|---|---|---|
| Amina features two people | Yes | f3 Amina to Brian (`connections`, position 1) and f6 Amina to Kahawa Corner (`public`, position 2) |
| A `connections` vouch | Yes | f3 and f7 |
| A `circles` vouch | Yes | f4 Amina to Zawadi, circle "close friends", not featured |
| A vouch hidden by its subject | Yes, but on Amina | f7 Wanjiru to Amina, `hiddenBySubject: true` |
| **Brian hiding one received vouch** | **No** | Brian's only received vouch is f3 (not hidden) |
| A business Top 8 ("Trusted partners") | No | no vouch has a business author |
| More than 6 endorsements on one page | No | the most is 3 (Amina). "Show all" is covered by unit and markup tests only. |

**Numbered steps for Dominic:**

1. **Add a vouch that Brian hides.** In `VOUCHES` add `{ id: "00000000-0000-4000-8000-0000000000f8", author: "otieno", subject: "brian", body: <invented sentence>, audience: "public", top8Position: null, hiddenBySubject: true, circles: [] }`. Otieno and Brian are an accepted connection (`RELATIONSHIPS`), and no Otieno to Brian vouch exists. Result: Brian's Received_Tab shows one visible and one hidden vouch, and a stranger sees none of Brian's endorsements.
2. **Optional: add a business Top 8.** Add `{ id: "...f9", author: "kahawacorner", subject: "shambafresh", audience: "public", top8Position: 1, hiddenBySubject: false, circles: [] }`. The two businesses are an accepted connection. Result: `/kahawacorner` shows "Trusted partners" by eye.
3. **Apply it.** Ask Dominic for approval, then `npm run seed` and `npm run seed:verify` (the seed is idempotent; the verify fingerprint will change). `supabase/seed/README.md` says "seven vouches" and would need its count updated. Without approval the demo checks of Playwright test 3 still run on the existing cast, and the hide flow is shown on Amina's page instead of Brian's.
4. **Demo login question.** A signed in review needs a login that can vouch, and the seeded emails cannot receive a magic link. Options: **A (recommended, as in Specs 02 to 04):** Dominic signs in as himself with two real logins of his own, connects them, and reviews the vouch flow between them; no Playwright signed in test. **B:** Dominic changes one demo user's email in the Supabase Auth dashboard to a mailbox he controls (a data change on the hosted project, so it needs his explicit go-ahead). **C:** a signed in test helper that mints a session, which needs the secret key outside `supabase/seed/` and is refused by `privacy.md`. The developer proceeds with A unless Dominic chooses otherwise, and never invents, prints or logs a credential.

## Decisions to record (Req 33.5)

Written as `docs/decisions/NNN-title.md` with context, decision and consequences.

- **017 `hidden-vouch-absence-and-profile-caching`**: what the Database does (a Hidden_Vouch is left out of the subject's `received` list for every viewer, including the author), who can notice (an author who looks), why Dominic accepts it (resolved question 12), what removing it would need (a different `page_items` rule and a migration), and that no other signal is added. Also what the profile page did before (signed in only `no-store`, signed out unmarked) and what it does now (every non prefetch response `private, no-store`, plus the page level prefetch guard). Mirrored in `docs/SECURITY.md` among the silence rules.
- **018 `vouch-button-and-form-routes`**: `decideVouchButton` as the one decision, the nine rows, Database guards remain the rule; form routes under `(app)/vouches` because of the circle silence test; no `loading.tsx` on routes that call `notFound()`; handle in `?to=`.
- **019 `profile-sections-and-shared-section-list`**: `page_items` once per render in `profiles/page-rows.ts`, why the call lives there (the view-as scan bans the word), `SectionList` props instead of two components, the cap of 6 with `<details>`, the Card_Profile_Helper replacing `getDisplayNames`, `RendererProps` extended additively. Carries a one line note for decision 013: cards in the preview link to `/<handle>`, and those links are navigation only (a `GET`, no write), so "read only by construction" still holds; decision 013 gets the same one line.
- **020 `top8-as-one-set-top8-call`**: operations applied server side to the Database's current list, then one `set_top8`; typed refusals; swap semantics; gaps closed by the next save; always reload.
- **021 `search-trust-line`**: the trust line on the Result_Card, only above 0, counts featured public vouches even when hidden (NQ-4); decision 016 is not edited.
- **022 `close-vouches-updated-at`**: the leak (Fact 9), the revoke, the trigger kept, the rollback migration, why no property test, and that `content_items.updated_at` is out of scope.

## Risks and open points

- **Known limits carried over** (requirements, Known limits): a Hidden_Vouch is absent from Endorsements for every viewer; the page loads every endorsement at once and the cap only shortens it; names come from one `.in()` read (about 150 uuids, `shortcut:` comment kept); the audience read is one call per featured vouch (at most 8); vouch text is public user content with no report function yet; a subject cannot decline a vouch; the search trust number can exceed the visible endorsements; a manager viewing a business page as themselves sees no Owner_Prompt; no signed in e2e test; no property test run.
- **`db reset --linked` wording.** `AGENTS.md` forbids `supabase db reset --linked` "unless Dominic explicitly asks", while Requirement 26.4 forbids it outright. Suggest a small task to align `AGENTS.md` with 26.4 (docs only, in the docs commit).
- **Prefetch test method.** The proxy matcher skips requests with `next-router-prefetch` or `purpose: prefetch`. The Playwright test sends those headers with `request.get`, with and without `rsc: 1`. Whether Next answers such a request with HTML or a flight payload, the assertions are on the body text, with a control request. The developer confirms the response status on the first run. If the framework behaves differently the unit level `unstable_doesMiddlewareMatch` check and the page level guard still hold.
- **`.in("id", ids)` limit.** Cards and the Vouches_Screen use one read of up to about 150 uuids. A profile with a Top 8 (at most 8) and many endorsements could pass that on a very popular page. Chunk the ids or add a function then.
- **Two "Sign in" links.** A signed out visitor sees "Sign in to connect" and "Sign in to vouch" side by side (Req 1.4 asks for the second). Accepted; a later polish pass may merge them.
- **Preview collapse.** `ENDORSEMENTS_VISIBLE = 6` applies in the preview too, so the two screens cannot drift. This changes one Spec 03 behaviour (the preview never collapsed before); no existing test uses more than 6 received rows.
- **Static public pages and `no-store`.** `/privacy`, `/terms` and `/offline` fit the handle shape, so they now carry `private, no-store` signed out. The existing service worker test confirms `/offline` is still precached.
- **Unmapped Database codes.** `vouch.immutable` and `vouches_audience_allowed` are not mapped (the App cannot reach them) and show the generic message if they ever occur.
- **No batch audience function.** If the Written_Tab ever shows the audience of every vouch, 8 parallel calls become N calls; raise it with Dominic first (Req 26.2).
