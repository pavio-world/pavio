# Design Document

## Overview

Spec 02 builds the screens and server code on top of the rules that already live in the database (Spec 00) and the app shell (Spec 01). It adds:

- the public profile page at `/[handle]` with a Relationship_Button;
- connect, follow, accept, decline, withdraw and remove, as the acting profile;
- the Requests_Screen (`/connections`);
- the Circles_Screen and Circle_Detail_Screen (`/circles`, `/circles/[id]`);
- business creation through one new database function, `public.create_business`, plus a policy change that closes the direct insert path;
- the business edit screen (`/business/edit`) and the person edit screen (`/edit`);
- navigation, route lists and translations for all of the above.

There are three migrations, each applied only after Dominic approves it, in this order:

| # | Name | What it does | Pavio rule |
|---|---|---|---|
| 1 | `reserve_connections_and_business_handles` | Reserves `connections` and `business`. | Req 18.1 |
| 2 | `create_business_function` | Adds `public.create_business`. | Req 13 |
| 3 | `close_direct_business_insert` | Alters `profiles_authenticated_insert` to `type = 'person'`. | Req 19 |

The database stays the only place that decides what a viewer may see or do. The app adds no visibility rule, no second SQL function for visibility, and no use of the secret key.

### Key design decisions

| Decision | Choice | Why |
|---|---|---|
| Relationship button | One pure function, `decideButton`, in `src/features/relationships/button-state.ts`. | Req 2.1. Testable with fast-check. The page and the client component only render its answer. |
| Acting profile on every write | Server actions call `getActingContext()` and pass `acting.profileId` to the database. The `pavio_acting` cookie is a hint, never trusted. | `getActingContext()` already checks the cookie against `my_profiles()`. The RPCs check `acts_as` again. |
| Error mapping | Extend the existing `mapDbError` with two result kinds (`message`, `alreadyDone`) and a `field` name. | One Error_Map (Req 3.11). Existing callers keep working. |
| Business creation | `SECURITY DEFINER` function that checks `acts_as(p_acting)` and that the acting profile is a person, then inserts profile and details. | After migration 3 `authenticated` cannot insert a business. Only owner rights can. The function is the control for decision i. |
| Confirm dialogs | One small client component built on the native `<dialog>` element. | Used three times (remove connection, delete circle, change handle). No new package. |
| Circle names in URLs | Circles are addressed by uuid only. | Req 7.2. |
| Profile page placement | `src/app/(public)/[handle]/page.tsx`, as Spec 01 assumed. | Reserved handles and the route coverage test already expect it. |

## Architecture

### Request flow for `/[handle]`

```mermaid
flowchart TD
  A[Request /Handle] --> P[proxy.ts: refresh session, add x-pathname, CSP]
  P --> S{signed in?}
  S -- yes --> NS[add Cache-Control private, no-store]
  S -- no --> G
  NS --> G[page.tsx server component]
  G --> N[normaliseHandle: lowercase then regex]
  N -- invalid --> NF[notFound]
  N -- valid --> Q[getPublicProfile: profiles + business_details.category]
  Q -- no row --> NF
  Q -- row --> C[relationship_counts RPC]
  Q --> V[getOnboardingInfo: userId and onboarding state]
  V -- onboarded --> R[getActingContext then my_relationships acting]
  C --> D[decideButton]
  R --> D
  V -- not onboarded or signed out --> D
  D --> UI[render header, tags, bio, counts, Relationship_Button]
```

There is no `loading.tsx` under `[handle]`, so `notFound()` returns HTTP 404 before any bytes stream.

### Write flow for relationship actions

```mermaid
sequenceDiagram
  participant B as Browser (RelationshipButton)
  participant A as Server action
  participant H as getActingContext
  participant D as Postgres RPC
  B->>A: sendRequest({ targetId, kind })
  A->>A: Zod parse (uuid, enum)
  A->>H: acting profile from my_profiles()
  A->>D: request_relationship(p_from = acting, p_to, p_type) as the user
  D->>D: acts_as(p_from), guards, notifications
  D-->>A: id or error
  A->>A: mapDbError, revalidatePath
  A-->>B: { ok } or { ok: false, message }
```

### Layering

- `src/app/**`: thin route files. They read, compose and render.
- `src/features/<feature>/`: `schema.ts`, `queries.ts`, `actions.ts`, pure helpers, components.
- `src/lib/supabase/errors.ts`: the Error_Map. `src/lib/supabase/columns.ts`: the public column list.
- Database: three new migrations and three new pgTAP files or edits.

## Components and Interfaces

### Folder layout (every file this spec creates or changes)

```
src/
  app/
    (public)/[handle]/page.tsx          NEW  public profile page (noindex)
    (app)/connections/page.tsx          NEW  Requests_Screen
    (app)/circles/page.tsx              NEW  Circles_Screen
    (app)/circles/[id]/page.tsx         NEW  Circle_Detail_Screen
    (app)/business/new/page.tsx         NEW  Business_Create_Screen
    (app)/business/edit/page.tsx        NEW  Business_Edit_Screen
    (app)/edit/page.tsx                 NEW  Person_Edit_Screen
    (app)/layout.tsx                    EDIT nav links and aria-current
    (app)/home/page.tsx                 EDIT link to /business/new
    robots.ts                           EDIT disallow four prefixes
  proxy.ts                              EDIT APP_ROUTES, no-store for profile paths when signed in
  lib/pwa/network-only.ts               EDIT four prefixes (+ network-only.test.ts)
  lib/supabase/errors.ts                EDIT Error_Map (+ new errors.test.ts)
  lib/validation.ts                     NEW  uuidSchema (one line, shared)
  components/initials-avatar.tsx        NEW
  components/confirm-dialog.tsx         NEW  client, native <dialog>
  features/
    profiles/
      queries.ts                        NEW  getPublicProfile, getRelationshipCounts
      handle.ts                         NEW  normaliseHandle (pure) (+ test)
      schema.ts                         NEW  person edit Zod schema, parseTags (+ test)
      actions.ts                        NEW  updatePerson
      public-profile.tsx                NEW  server component for the page body
      person-edit-form.tsx              NEW  client form
    relationships/
      button-state.ts                   NEW  decideButton (pure) (+ test)
      group.ts                          NEW  groupRelationships (pure) (+ test)
      queries.ts                        NEW  getMyRelationships
      actions.ts                        NEW  sendRequest, respond, removeRelationship
      relationship-button.tsx           NEW  client
      request-lists.tsx                 NEW  client rows with actions
    circles/
      schema.ts                         NEW  Zod schemas (+ test)
      label.ts                          NEW  prefillLabel, shownLabel, pickCandidates (pure) (+ test)
      queries.ts                        NEW  listCircles, getCircle, getMembers
      actions.ts                        NEW  create, rename, saveLabel, delete, addMember, removeMember
      circle-forms.tsx                  NEW  client components
    business/
      schema.ts                         NEW  Business_Fields Zod schema (+ test)
      actions.ts                        NEW  createBusiness, updateBusiness
      business-form.tsx                 NEW  client form, shared by create and edit
  features/onboarding/schema.ts         EDIT export DOT_COLOURS
  config/strings/en.ts, sw.ts           EDIT new keys (same set in both)
supabase/migrations/                    three NEW files
supabase/tests/                         18_create_business, 19_profiles_insert_policy (NEW);
                                        01_schema, 02_security_definer, 04_business_managers,
                                        17_terms_acceptances (EDIT)
tests/e2e/profile-and-gates.spec.ts     NEW
docs/decisions/009-...                  NEW
```

### 1. Public profile page `/[handle]`

**Handle gate.** `normaliseHandle(raw: string): string | null` in `src/features/profiles/handle.ts` returns `raw.toLowerCase()` when it matches `HANDLE_REGEX` (imported from `features/onboarding/schema.ts`), otherwise `null`. A `null` calls `notFound()` before any database call (Req 1.2, 1.3).

**Reads** (all through the Server_Client, so RLS and grants apply):

| Read | Call | Notes |
|---|---|---|
| Page profile | `from("profiles").select(PUBLIC_PROFILE_COLUMNS + ", business_details(category)").eq("handle", h).maybeSingle()` | Uses the 14 granted columns. `business_details` is public (`select` policy `true`). Only `category` is selected because it is the only business field the page shows. |
| Counts | `rpc("relationship_counts", { p_profile_id })` | Executable by `anon`. Returns `connections` and `followers`, no ids. |
| Viewer state | `getOnboardingInfo()` | Gives `userId` (null when signed out) and the onboarding state. |
| Acting profile | `getActingContext()` | Only when the state is `onboarded`. |
| Relationship | `rpc("my_relationships", { p_acting })`, then pick the row whose `other_profile_id` equals the page profile id | A person and a business pair can hold only a follow. A same type pair can hold only a connection. So at most one row matches. A declined outgoing request already reads as `pending`. |

If the profile read returns no row the page calls `notFound()`. A missing handle, an invalid format and a hidden profile all end in the same call, so status and body are identical (Req 1.4, 1.5). Today every profile row is readable, so "hidden" cannot occur yet. The branch is already the right one for when it can.

**What a signed in viewer sees** beyond what a stranger sees: the Relationship_Button in the state `decideButton` returns, an edit link on their own person page or on the business page they act as (Req 1.13, 1.16), and nothing else. All other page content is the same for everyone. The App contains no visibility rule (Req 1.7).

**Rendering.** `public-profile.tsx` shows, in this order: Initials_Avatar, display name (always), handle, business category and location (businesses, when present), bio (when present), "what I do" tags (when present), counts, button. Counts show connections for a person, followers and connections for a business (Req 1.11). The avatar uses a lookup object of literal Tailwind classes (`bg-dot-terracotta`, ...). Dynamic class names would not be generated by Tailwind.

**Metadata and caching.**
- `export const metadata = { robots: { index: false, follow: false } }`. The title is static, so no database read is needed for it (Req 1.12). `sitemap.ts` is unchanged.
- The page reads cookies through the Server_Client, so Next renders it dynamically.
- `proxy.ts` adds `Cache-Control: private, no-store` when a verified session exists and the path is one segment that matches the handle format (Req 1.14). The service worker already answers every navigation with `NetworkOnly`, so profile pages never reach Cache Storage.

### 2. The button decision function

File: `src/features/relationships/button-state.ts`. Pure. No imports from Supabase or Next.

```ts
export type ProfileType = "person" | "business";

export type ButtonViewer =
  | { kind: "signed_out" }
  | { kind: "needs_setup" }                       // signed in, not an Onboarded_User
  | { kind: "onboarded"; actingId: string; actingType: ProfileType; managedIds: readonly string[] };

export type ButtonPage = { id: string; type: ProfileType };

// One row of my_relationships for this pair, or null. Status is as the database returns it.
export type ButtonRelationship = {
  type: "connection" | "follow";
  direction: "outgoing" | "incoming";
  status: "pending" | "accepted" | "declined";
} | null;

export type ButtonState =
  | "none" | "sign_in" | "finish_setup" | "connect" | "request_sent"
  | "respond" | "connected" | "follow" | "following";

export function decideButton(v: ButtonViewer, page: ButtonPage, rel: ButtonRelationship): ButtonState;
```

**Decision table.** Rules are evaluated top to bottom; the first match wins. This gives Req 2.17: a state from rows 6 to 14 is returned only when rows 1 to 5 did not match.

| # | Viewer | Page | Relationship | Result | Req |
|---|---|---|---|---|---|
| 1 | `signed_out` | any | any | `sign_in` | 2.2, 2.13 |
| 2 | `needs_setup` | any | any | `finish_setup` | 2.3, 2.14 |
| 3 | onboarded, `managedIds` contains `page.id` | any | any | `none` | 2.4, 2.15 |
| 4 | onboarded, acting business | person | any | `none` | 2.5, 2.16 |
| 5 | onboarded, acting person | business | `type = follow` (outgoing) | `following` | 2.7 |
| 6 | onboarded, acting person | business | anything else | `follow` | 2.6 |
| 7 | onboarded, same type | same type | none | `connect` | 2.8 |
| 8 | onboarded, same type | same type | connection, accepted | `connected` | 2.11 |
| 9 | onboarded, same type | same type | connection, outgoing, pending or declined | `request_sent` | 2.9 |
| 10 | onboarded, same type | same type | connection, incoming, pending | `respond` | 2.10 |
| 11 | onboarded, same type | same type | connection, incoming, declined | `connect` | 2.12 |
| 12 | onboarded, same type | same type | a `follow` row (cannot exist for this shape) | `connect` | defensive |

"Acting person, page person" and "acting business, page business" are both the same-type case (rows 7 to 12). A person acting on a business page never sees a connect button, only follow. A business acting on a business page sees connect (suppliers and partners).

Row 11 matters. When Brian declined Amina and Amina's page shows Brian's page, Brian sees `connect`. Pressing it calls `request_relationship`, and the guard replaces the declined row (Spec 00 Req 8.18).

**Declined reads as pending to the sender.** The database masks the status (`my_relationships` returns `pending` for the requester of a declined connection). The function also maps an outgoing `declined` to `request_sent`, so the guarantee does not depend on the mask alone (Req 2.9, 3.10).

**Rendering of each state** (client component `relationship-button.tsx`, Req 2.18 to 2.21):

| State | Render |
|---|---|
| `none` | nothing |
| `sign_in` | link "Sign in to connect" to `/sign-in?next=/<handle>` |
| `finish_setup` | link to `/onboarding?next=/<handle>` |
| `connect` | button Connect |
| `follow` | button Follow |
| `request_sent` | text "Request sent" and a Withdraw button |
| `respond` | Accept and Decline buttons |
| `connected` | text "Connected" and a Remove button (confirm dialog) |
| `following` | text "Following" and an Unfollow button |

The component receives the state, the page profile id and the relationship id (when one exists). It never decides anything itself.

### 3. Relationship server actions

File: `src/features/relationships/actions.ts` (`"use server"`).

```ts
export type ActionResult = { ok: true } | { ok: false; message: string };

sendRequest(input: { targetId: string; kind: "connection" | "follow" }): Promise<ActionResult>
respond(input: { relationshipId: string; accept: boolean }): Promise<ActionResult>
removeRelationship(input: { relationshipId: string }): Promise<ActionResult>
```

Every action does the same steps:

1. Parse the input with Zod: `uuidSchema` for ids, `z.enum(["connection","follow"])`, `z.boolean()`. A parse failure returns `error.generic`.
2. `const ctx = await getActingContext()`. No context returns `error.generic`. The acting profile is `ctx.acting.profileId`. No acting id comes from the browser (Req 3.2).
3. `const supabase = await createClient()`. This is the signed in user's client, so the RPC runs as `authenticated` with the user's `auth.uid()`.
4. Call the RPC:

| Action | RPC |
|---|---|
| `sendRequest` | `request_relationship({ p_from: acting, p_to: targetId, p_type: kind })` |
| `respond` | `respond_to_connection({ p_relationship_id, p_accept })` |
| `removeRelationship` | `remove_relationship({ p_relationship_id })` |

5. On error: `mapDbError(error)`, log the error code only, return `{ ok: false, message: t(key, lang) }`.
6. On success: `revalidatePath("/", "layout")` and return `{ ok: true }`. The pages are dynamic. The call clears the client router cache so the page and the counts re-render with the new state (Req 3.9). `shortcut: layout-wide revalidation, narrow to the two paths if it ever shows in a profile.`

The unused `target type` check is not repeated in TypeScript. The database guards own it.

**Error rows added to the Error_Map** (Req 3.11 to 3.14):

| Postgres code | Message | Key | Shown as |
|---|---|---|---|
| `PT403` | `acting.not_allowed` | `relationship.error.notAllowed` | message |
| `PT403` | `relationship.only_target_responds` | `relationship.error.notAllowed` | message |
| `PT422` | `relationship.self` | `relationship.error.notAllowed` | message |
| `PT422` | `relationship.managed_page` | `relationship.error.notAllowed` | message |
| `PT422` | `relationship.business_to_person` | `relationship.error.notAllowed` | message |
| `PT422` | `relationship.follow_shape` | `relationship.error.notAllowed` | message |
| `PT422` | `relationship.connection_shape` | `relationship.error.notAllowed` | message |
| `PT409` | `relationship.exists` | `relationship.error.exists` | message (same for pending and declined) |
| `PT404` | `relationship.not_found` | `relationship.error.gone` | message |
| `PT404` | `relationship.profile_not_found` | `relationship.error.gone` | message (same text as above) |
| `PT422` | `relationship.bad_transition` | `relationship.error.changed` | message |
| anything else | any | `error.generic` | generic |

### 4. Requests_Screen `/connections`

Server component. It reads once: `getMyRelationships(acting.profileId)` (`my_relationships`), then calls the pure `groupRelationships(rows, actingType)`:

```ts
export type RelationshipRow = {
  relationship_id: string; type: "connection" | "follow"; direction: "outgoing" | "incoming";
  status: "pending" | "accepted" | "declined";
  other_profile_id: string; other_handle: string; other_display_name: string; other_type: ProfileType;
};
export type Grouped = {
  incoming: RelationshipRow[];      // connection, incoming, pending     -> Accept / Decline
  sent: RelationshipRow[];          // connection, outgoing, pending     -> Withdraw
  connections: RelationshipRow[];   // connection, accepted               -> Remove (confirm)
  followers: RelationshipRow[];     // follow, incoming (business acting) -> no action
  following: RelationshipRow[];     // follow, outgoing (person acting)   -> Unfollow
};
```

Incoming `declined` rows are dropped (Req 4.5). Outgoing rows arrive as `pending` (masked) and land in `sent`. Followers show no remove action (Req 4.3, gap recorded in `docs/future-features.md` by Req 22). Each row links to `/<other_handle>`. Empty lists show a translated empty state with one next step. Because the screen reads the acting profile on every render, switching profile changes the lists (Req 4.8).

Client row components call `respond`, `removeRelationship` through `useTransition`. Remove on a connection opens `ConfirmDialog` with the text that the person also leaves every circle of both profiles and is not told (Req 3.8).

### 5. Circle screens

**Reads** (Server_Client, existing policies: `circles` and `circle_members` are readable only where `acts_as(owner)`):

| Screen | Query |
|---|---|
| `/circles` | `from("circles").select("id, private_name, show_member_label, member_label, is_all_followers, created_at").eq("owner_profile_id", acting).order("created_at").order("id")`. Followers count from `relationship_counts(acting).followers` for a business. |
| `/circles/[id]` | Same select, `.eq("id", id).eq("owner_profile_id", acting).maybeSingle()`. A missing id, another owner's circle and another profile's circle all call `notFound()` (Req 6.7). `id` is checked with `uuidSchema` first. |
| members | `from("circle_members").select("member_profile_id, member:profiles!member_profile_id(handle, display_name)").eq("circle_id", id)`. Only public `profiles` columns are used. |
| candidates | `my_relationships(acting)` then `pickCandidates(rows, actingType, memberIds)`. |

The list shows the All_Followers_Circle first (Req 11.1), then the other circles by `created_at`, `id`. The page title is static. The `id` is the only circle identifier in any URL (Req 7.2).

**Column grants used** (Spec 00, migration `create_circles`): `select` and `delete` on the table; `insert (owner_profile_id, private_name, show_member_label, member_label)`; `update (private_name, show_member_label, member_label)`. `is_all_followers` is never written. `circle_members` has `select, insert, delete`.

**Actions** (`features/circles/actions.ts`). Each parses with Zod, takes the acting profile from `getActingContext()`, uses the user client and scopes the write with `.eq("owner_profile_id", acting)` (RLS enforces it again).

| Action | Write |
|---|---|
| `createCircle({ name })` | `insert({ owner_profile_id: acting, private_name })` |
| `renameCircle({ id, name })` | `update({ private_name }).eq("id", id).eq("owner_profile_id", acting).select("id")` |
| `saveLabel({ id, show, label })` | show on: `update({ show_member_label: true, member_label: label })`. Show off: `update({ show_member_label: false })` only, so the stored label is kept (Req 8.5, 8.6). |
| `deleteCircle({ id })` | `delete().eq("id", id).eq("owner_profile_id", acting).select("id")` |
| `addMember({ circleId, profileId })` | `insert({ circle_id, member_profile_id })` |
| `removeMember({ circleId, profileId })` | `delete().eq("circle_id").eq("member_profile_id").select("id")` |

Updates and deletes ask for the affected row (`.select("id")`). An empty result gives a translated "not found" message, the same for a missing circle and another owner's (Req 6.7).

**Schemas** (`features/circles/schema.ts`): `privateNameSchema = z.string().trim().min(1).max(50)`; `memberLabelSchema` the same; `saveLabelSchema` is a discriminated union on `show` so the label is required only when `show` is true (Req 8.7).

**Label switch and prefill** (pure, `features/circles/label.ts`):

```ts
// Value shown in the label field when the owner turns the switch on (Req 8.3, 8.4, 11.5).
prefillLabel(storedLabel: string | null, fallbackName: string): string
  // storedLabel if it has non blank text, else fallbackName
// Label members could see, or null (Req 8.9). Null whenever the switch is off.
shownLabel(show: boolean, storedLabel: string | null): string | null
pickCandidates(rows: RelationshipRow[], actingType: ProfileType, memberIds: ReadonlySet<string>): RelationshipRow[]
```

`fallbackName` is the Private_Name for an ordinary circle and the translated `circles.allFollowers` string for the All_Followers_Circle. The form always sends a non empty label when the switch is on, so the database's own pre fill never runs. This matches the fix migration (`20261125233543`): the database pre fills only when the switch turns on with an empty label, and rejects an empty label while the switch is already on with `PT422 circle.label_required`. Turning the switch off keeps the stored label. Renaming keeps the label.

**All followers entry.** It is the row with `is_all_followers = true`. It shows the translated name, a "built in" marker and the follower count. Its detail screen offers only the label switch and field, a line that every follower is in it automatically, and no member list or member actions. Rename, delete, add and remove are not rendered. The database still rejects them with `circle.all_followers_fixed`, which maps to `error.generic` (Req 11.6).

**Member picker.** `pickCandidates` keeps rows that are accepted connections (type `connection`, status `accepted`) and, when the acting profile is a business, rows of type `follow`. It removes profiles already in the circle. The database guard (`circle_members_guard`) is the real control.

**Refusal messages.**

| Postgres | Key | Shown as |
|---|---|---|
| `23505` on `circles_owner_name_uq` | `circles.error.nameTaken` | field `privateName` |
| `PT422 circle.label_required`, `23514` on `circles_member_label_length` or `circles_label_when_shown` | `circles.error.labelInvalid` | field `memberLabel` |
| `PT422 circle.member_not_connected`, `PT422 circle.self` | `circles.error.notConnected` | message |
| `23505` on `circle_members_circle_member_key` | none | `alreadyDone`: the action returns `ok` |
| `PT422 circle.all_followers_fixed` and anything else | `error.generic` | generic |

**Relationship removal.** The App never deletes `circle_members` rows when a relationship ends. `private.relationships_after_delete` does it (Req 9.8). The next render of the detail screen shows the result. A line on the screen says that removing a connection also removes them from every circle (Req 9.10).

**"Nothing to share yet".** A single translated line, `circles.nothingToShare`, appears on the Circles_Screen (Req 6.8).

### 6. Silence: enforcement and verification

Circles are silent because no code path tells anyone about them. This spec keeps it that way:

1. **No notification writes.** Circle actions only touch `circles` and `circle_members`. Those tables have no trigger that calls `private.notify`, and this spec adds none. Relationship triggers still write the three existing notices (`connection_request`, `new_follower`, `connection_accepted`). They name no circle.
2. **No member visible data.** `circles` and `circle_members` select policies are `acts_as(owner)`. No public function returns a circle name. The public page, the Requests_Screen and every other page a non owner can load import nothing from `features/circles`.
3. **No names outside the owner's screens.** Private names are rendered only by `/circles` and `/circles/[id]`. URLs carry the uuid. Page titles are static. Server logs carry the error code only. `logDbError(scope, error)` in `errors.ts` writes `scope` and `error.code`, never `error.message`, because a unique violation message names the index and some details carry the value.
4. **The All_Followers_Circle name** is rendered from the string catalogue, not from the stored text (Req 7.4).

**Checks:**

| Check | Type |
|---|---|
| A circle create, rename, label, delete, add and remove leave `notifications` row counts unchanged | new pgTAP file `20_circle_silence.test.sql` (about 6 assertions) |
| `circles` and `circle_members` unreadable by a non owner | already in `06_circles` and `09_circle_privacy` |
| No file under `src/app/(public)`, `src/features/profiles`, `src/features/relationships` imports `features/circles` | new unit test `src/features/circles/silence.test.ts` that reads the source tree |
| Route builders take only uuids | same unit test: the only circle href helper takes a uuid and is tested |

**The privacy reviewer must verify** (Req 10.4):
- `20_circle_silence` passes and no migration of this spec touches circle tables, triggers or policies.
- A non owner login cannot read a circle name through any new query, function or page.
- `create_business` and the policy change reveal nothing new to a non owner.
- The profile page reads only `PUBLIC_PROFILE_COLUMNS`, `business_details.category` and `relationship_counts`.
- No `console.*` call prints `error.message` for circle actions.

### 7. `public.create_business` (Migration 2)

#### Why `SECURITY DEFINER`

After Migration 3 the `authenticated` role cannot insert a profile of type `business`: the policy allows only `type = 'person'`. A function that runs with the caller's rights could not create a business at all. The function therefore runs with the owner's rights (as every other write RPC in Pavio does), and it stays safe because it does its own checks before it writes anything. It also keeps profile, details, owner row and all followers circle in one transaction.

#### How it stays safe

| Concern | Control |
|---|---|
| Name resolution attacks | `set search_path = ''` and every object fully qualified, as in `request_relationship`. |
| Acting as someone else | `public.acts_as(p_acting)` is checked first. It uses `auth.uid()`. |
| A business creating a business | The acting profile must exist with `type = 'person'`. Checked second, still before any insert. |
| Too many business pages | The login may control at most 10 business profiles (decision k). Checked third, still before any insert. The count is the `profile_managers` rows of `auth.uid()` in any role (owner or manager) joined to `profiles` of type `business`: the same set `private.controls(auth.uid(), id)` accepts and `public.my_profile_ids()` returns, restricted to businesses. A business has `owner_user_id` null, so only `profile_managers` can link it to a login. |
| Owner of the new business | Never a parameter. The existing trigger `private.profiles_after_insert` inserts the owner row for `auth.uid()`. |
| Wrong type | `type` is hard coded to `'business'` in the function. There is no type parameter. |
| Invalid values | Existing constraints and triggers: `profiles_handle_format`, `profiles_display_name_length`, `profiles_bio_length`, `profiles_city_length`, `business_details_category_length`, `profiles_before_write` (reserved handles), `business_details_guard`, and the deferred `profiles_business_has_owner`. The App validates with Zod first. |
| What it returns | Only the new profile `uuid`. |
| Who can call it | `revoke ... from public`, `from anon, authenticated`, then `grant execute ... to authenticated`. |

**`auth.uid()` inside a definer function.** `auth.uid()` reads the request JWT claims setting (`request.jwt.claims`). That setting does not change when a function runs with its owner's rights. The repository already depends on this: `public.acts_as` and `my_profiles()` are definer functions that call `auth.uid()`, and `private.profiles_after_insert` (a definer trigger function) inserts the owner row for `auth.uid()`. The pgTAP file for this migration proves it again by asserting that exactly one owner row exists for the calling login after a call.

**`is_api_caller()` in `profiles_before_write`.** The trigger uses `private.is_api_caller()` only on the `person` insert branch, to set `owner_user_id := auth.uid()`. `private.is_api_caller()` reads `auth.jwt() ->> 'role'`, which is also unchanged inside a definer function. The business branch sets `owner_user_id := null` whatever the caller is. `create_business` inserts only a business, so the function behaves the same as a direct insert would have. Nothing needs designing around.

**Owner rights and RLS.** The function owner (`postgres`) owns the tables and the policies do not use `FORCE ROW LEVEL SECURITY`, so the inserts bypass the insert policy. The `acts_as` and person checks replace it.

#### SQL sketch

```sql
-- Migration 2: create_business_function
-- Spec 02 Req 13. Atomic business creation for the signed in login acting as its own person profile.
create or replace function public.create_business(
  p_acting uuid,
  p_handle text,
  p_display_name text,
  p_category text,
  p_city text,
  p_bio text,
  p_dot_colour public.dot_colour
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer;
begin
  -- All three checks run before any insert (Req 13.19).
  if not public.acts_as(p_acting) then
    raise exception using errcode = 'PT403', message = 'acting.not_allowed';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = p_acting and p.type = 'person'
  ) then
    raise exception using errcode = 'PT403', message = 'business.must_act_as_person';
  end if;
  -- Business_Limit: businesses the login controls, any manager role (Req 13.21, 13.22).
  select count(*) into v_count
  from public.profile_managers m
  join public.profiles b on b.id = m.profile_id and b.type = 'business'
  where m.user_id = auth.uid();
  if v_count >= 10 then
    raise exception using errcode = 'PT422', message = 'business.limit_reached';
  end if;

  -- Triggers add the owner row (for auth.uid()) and the all followers circle.
  insert into public.profiles (type, handle, display_name, bio, city, dot_colour)
  values ('business', p_handle, p_display_name, p_bio, p_city,
          coalesce(p_dot_colour, 'terracotta'::public.dot_colour))
  returning id into v_id;

  insert into public.business_details (profile_id, category)
  values (v_id, p_category);

  return v_id;
end;
$$;

revoke execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) from public;
revoke execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) from anon, authenticated;
grant execute on function public.create_business(uuid, text, text, text, text, text, public.dot_colour) to authenticated;
```

Notes on the sketch:
- No `exception` block. Any error ends the statement and the whole call rolls back, so no profile, details, manager or circle row remains (Req 13.8).
- `p_dot_colour` null falls back to the column default value, so a caller cannot trigger a not null error by omission.
- A null handle or display name raises `23502` (not null violation). The App never sends null, and the Error_Map shows `error.generic` for it.
- The deferred trigger `profiles_business_has_owner` runs at commit. The owner row already exists, so it passes.
- A login may control at most 10 businesses (decision k). The 10th call succeeds because the count is 9 before it; the 11th sees 10 and is refused. Two parallel calls by the same login could both see 9 and create an 11th. `shortcut: no row lock on the count, acceptable for a soft limit of 10, add an advisory lock on auth.uid() if it ever needs to be strict.`

**Error rows added to the Error_Map for business and person writes:**

| Postgres | Key | Field |
|---|---|---|
| `PT422 profile.handle_reserved`, `23505` on `profiles_handle_uq` | `onboarding.handleTaken` (existing) | `handle` |
| `23514` on `profiles_handle_format` | `onboarding.handleInvalid` (existing) | `handle` |
| `23514` on `profiles_display_name_length` | `onboarding.displayNameInvalid` (existing) | `displayName` |
| `23514` on `profiles_bio_length` | `profile.error.bioLength` | `bio` |
| `23514` on `profiles_city_length` | `business.error.cityLength` | `city` |
| `23514` on `business_details_category_length` | `business.error.categoryLength` | `category` |
| `23514` on `profiles_what_i_do_valid` | `edit.error.tags` | `tags` |
| `PT403 business.must_act_as_person` | `business.error.mustActAsPerson` | message |
| `PT422 business.limit_reached` | `business.error.limitReached` | message |
| `PT403 acting.not_allowed` | `relationship.error.notAllowed` (same key as in section 3) | message |
| `PT422 profile.business_needs_owner`, `42501`, other | `error.generic` | generic |

### 8. Insert policy change (Migration 3)

```sql
-- Migration 3: close_direct_business_insert (applied after create_business_function)
-- Spec 02 Req 19.1. Only create_business may create a business.
alter policy profiles_authenticated_insert on public.profiles
  with check ((select auth.uid()) is not null and type = 'person');
```

The policy name, the `to authenticated` role and the `for insert` command stay as they are. `alter policy ... with check` changes only the expression. The `(select auth.uid())` wrapper keeps the performance advisor fix from `20261125211434`. A direct business insert now fails with `42501`. A person insert, which onboarding uses, is unchanged.

**Order and approval.** Migration 1 (reserved handles) first. Then I describe Migration 2 to Dominic and apply it only after he approves. Then I describe Migration 3 (with the new expression, the pgTAP checks and the `04` edits) and apply it only after a separate approval. Applying 3 before 2 would leave no supported way to create a business (Req 18.15).

### 9. pgTAP

**New file `18_create_business.test.sql`** (transaction, ends in `rollback`; fixtures inserted as `postgres` with no claims, as in `04`).

| Block | Checks |
|---|---|
| Structure | function exists; `prosecdef` true; `proconfig` holds `search_path=""`; returns `uuid`; `has_function_privilege` false for `public` and `anon`, true for `authenticated`. |
| Success | Signed in as Ann, who owns a person profile: call returns a uuid; the profile exists with type `business` and `owner_user_id` null; exactly one `profile_managers` row for Ann with role `owner`; exactly one `business_details` row with the given category; exactly one circle with `is_all_followers` for it; `my_profiles()` lists it; `is_profile_owner` is true. |
| Business acting as itself | After Ann creates a business, call again with `p_acting` set to that business: `PT403 business.must_act_as_person`. Same with a business Ann only manages. Row counts unchanged. |
| Acting id not controlled | `p_acting` set to another login's person profile, to a random uuid and to null: `PT403 acting.not_allowed`. Row counts unchanged. |
| Atomic failure | A category of 81 characters: `23514` on `business_details_category_length`. No profile with that handle, no manager row, no circle for it. Table driven for other failure points: display name of 81 characters, bio of 1001, city of 81, reserved handle, duplicate handle, bad format. Each leaves counts unchanged. |
| Anon | `set local role anon`: call fails with `42501`. |
| Business limit | One case (Req 13.23): signed in as a login that controls 9 businesses (fixtures inserted as `postgres` with `profile_managers` rows, one of them with role `manager` to prove any role counts), the call for the 10th succeeds; the next call raises `PT422 business.limit_reached`; counts of `profiles`, `business_details`, `profile_managers` and `circles` are unchanged by the refused call. About 4 assertions; the plan count of the file rises by that number. |

Row counts are captured into a temp table as `postgres` before a failing call and compared as `postgres` after it, because `authenticated` cannot read every row of `profile_managers` and `circles`.

**New file `19_profiles_insert_policy.test.sql`.**

| Check | Expectation |
|---|---|
| Policy expression | `pg_policies.with_check` for `profiles_authenticated_insert` contains `'person'` and not `'business'`. |
| Direct business insert | A login that has a person profile inserts `type = 'business'`: `42501`; no profile with that handle exists. |
| Person insert still works | A login with no person profile inserts a person: succeeds, and `owner_user_id` equals the login. |
| Type immutability | The owner updates her person profile with `type = 'business'`: `PT422 profile.immutable`; the profile is still `person` afterwards. No migration is needed. `private.profiles_before_write` already raises it (Req 19.9, 19.11). |

**New file `20_circle_silence.test.sql`** (named in Req 10.5 and 20.6). As an owner with accepted connections: create, rename, label, add member, remove member and delete a circle, then assert the `notifications` row count is unchanged and the member's `notifications` rows are unchanged. About six assertions.

**Edited `04_business_managers.test.sql`.** Both setup steps run as `authenticated` as Olivia, who acts as her person profile `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`.

1. `olivia_cafe`: the `lives_ok` becomes
   `select lives_ok($$ select public.create_business('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'olivia_cafe', 'Olivia''s Cafe', null, null, null, 'terracotta') $$, 'Olivia can create a business');`
   The test text and plan count stay the same. All later assertions stay unchanged.
2. **Side effect to handle.** `create_business` also inserts a `business_details` row. Later, Mark runs `insert into public.business_details (profile_id, category) values (olivia_cafe, 'cafe')` and expects it to succeed (`'Mark can add details to the business he acts as'`). With a row already present that insert would fail with `23505`. The smallest faithful change is one plain setup statement, with no assertion and no plan change, placed right after the creation step while Olivia is still the owner:
   `delete from public.business_details where profile_id = (select id from public.profiles where handle = 'olivia_cafe');`
   Every assertion then runs exactly as before. **Decided by Dominic** (Req 19.12).
3. `temp_biz`: the `do` block becomes `perform public.create_business('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'temp_biz', 'T', null, null, null, 'terracotta'); delete from public.profiles where handle = 'temp_biz'; set constraints all immediate; set constraints all deferred;`.

**Does the `temp_biz` check still test something?** Decided by Dominic: yes (Req 19.13). it can be expressed with `create_business` and it is not weakened. The original also ran as Olivia with a claim, so the trigger already added an owner row. What the step proves is the clause in `profiles_business_has_owner` that skips a business that no longer exists at commit: the delete cascades the owner row away, so without that clause the deferred check would raise `profile.business_needs_owner`. With `create_business` the same sequence happens, and the cascade now also removes the details row and the all followers circle. The test that proves the check can fail (`orphan_biz`, run as `postgres` with no claims) is unchanged and is not affected by the policy. No change to run the step as `postgres` is needed.

**Other edits caused by the new function and handles:**

| File | Edit |
|---|---|
| `01_schema.test.sql` | The `set_eq` list gets `'connections'` and `'business'` (33 words). The description names the 2 new words. Plan stays 73. |
| `17_terms_acceptances.test.sql` | The `unnest(array[...])` list gets the two words. Plan 28 to 30. |
| `02_security_definer.test.sql` | Named in Req 19.14 and 20.6. In the file, the `bag_eq` of public security definer functions (comment, array and description say 28) becomes 29 with `create_business` added, and the final `bag_eq` of definer functions executable by `authenticated` (27 names) becomes 28 with `create_business` added. The `anon` allowlist (6) and the 21 name authenticated only lists are not changed. Plan stays 60. |

`03_handles_profiles`, `05` to `17` insert businesses as `postgres` (confirmed: only the two `04` statements insert a business after `set local role authenticated`).

### 10. Reserved handles (Migration 1)

```sql
insert into public.reserved_handles (word) values ('connections'), ('business');
```

This is its own migration, the first one applied, so the route folders can ship without a window where a user can claim the word (Req 18.11). It is not merged with the function or the policy change, because each change has its own approval and its own commit (git.md). The statement matches the pattern that `reserved-handles.test.ts` parses (`insert into public.reserved_handles (word) values ...`). That test needs no code change. It already discovers the new folders `connections`, `business`, `circles` and `edit` and requires them to be reserved. `circles` and `edit` already are.

### 11. Business edit and person edit

**Business schema** (`features/business/schema.ts`):

```ts
const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v));
export const businessSchema = z.object({
  handle: handleSchema,                 // from features/onboarding/schema
  displayName: displayNameSchema,
  category: optionalText(80),
  city: optionalText(80),
  bio: optionalText(1000),
  dotColour: z.enum(DOT_COLOURS),       // DOT_COLOURS is exported from onboarding/schema
});
```

The schema rejects an uppercase handle, as onboarding does.

**Create** (`createBusiness`): parse, `getActingContext()`, then `rpc("create_business", { p_acting: acting.profileId, p_handle, p_display_name, p_category, p_city, p_bio, p_dot_colour })`. On success call `switchActingProfile(data)`, then `redirect("/" + handle)`. Errors go through the Error_Map: field errors on the matching fields, `business.error.mustActAsPerson` as a form message.

While acting as a business the screen shows the translated explanation and a button that calls `switchActingProfile` with the login's own person profile id (`ctx.managed.find(m => m.role === "person")`), then refreshes (Req 12.15, 12.16). TypeScript only routes and words; `create_business` is the control (Req 12.14).

**Edit** (`updateBusiness`): the screen redirects to `/home` unless the acting profile is a business. The form is pre filled from the public profile and `business_details` read.

1. Parse with `businessSchema` plus a hidden `confirmHandleChange` flag.
2. The server compares the submitted handle with `ctx.acting.handle`, which comes from `my_profiles()`. It never trusts a handle sent by the form for this comparison. If they differ and the flag is not `"yes"`, the action returns `{ needsConfirm: true }` and saves nothing (Req 14.8).
3. `from("profiles").update({ handle, display_name, bio, city, dot_colour }).eq("id", acting).select("id")`. Zero rows returns `error.generic` (Req 14.4). The `acts_as` update policy and the update column grant (which includes `handle`) apply.
4. `from("business_details").upsert({ profile_id: acting, category }, { onConflict: "profile_id" })` under the existing `acts_as` insert and update policies.

Two writes are not one transaction. A failure of the second leaves the profile fields saved and shows an error, and the user can submit again, so nothing is lost. `shortcut: two writes, move to one update function if edits ever need to be atomic.`

On the client the form compares the handle with its initial value on submit. A difference opens `ConfirmDialog` (Handle_Change_Dialog) with the translated warning that shared links to the old handle stop working. Confirm sets the hidden flag and submits. Cancel keeps the form as entered and saves nothing (Req 14.7, 14.9). The form has no opening hours, phone, website, address, photo, manager or delete controls (Req 14.10).

**Person schema** (`features/profiles/schema.ts`):

```ts
// Same rule as private.tags_valid and the profiles_before_write normalisation.
export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const tag = part.trim().toLowerCase();
    if (tag) seen.add(tag);            // Set keeps first seen order
  }
  return [...seen];
}
export const personSchema = z.object({
  displayName: displayNameSchema,
  bio: optionalText(1000),
  tags: z.string().transform(parseTags).pipe(
    z.array(z.string().min(1).max(40)).max(20)),
});
```

`optionalText` moves to a shared place or is repeated once; it is one line. A tag list over the limit is rejected, not cut, so the user sees the message.

`updatePerson` takes the acting profile from the helper, redirects to `/business/edit` when it is a business (the page does that before rendering), validates, then `update({ display_name, bio, what_i_do }).eq("id", acting).select("id")`. It writes only those three columns, which the `acts_as` update policy permits. Zero rows gives `error.generic`. `23514` on `profiles_what_i_do_valid` shows `edit.error.tags` on the tag field. On success the form shows the saved values and a link to `/<handle>`. A handle, photo, city, country, dot colour, theme or delete control is not offered (Req 15.14).

`shortcut: JavaScript lower casing and trimming can differ from Postgres lower() and btrim() for rare Unicode, in which case the check rejects the write and the user sees the tag message.`

### 12. Navigation, route lists, robots

- **Layout.** `NAV` becomes a list of `{ key, href? }`. Items with an `href` render as `Link` with `aria-current="page"` when `pathname` equals the href or starts with `href + "/"`. The edit item is current for `/edit` and `/business/edit`. Order: Connections (`/connections`, new key `nav.connections`), Circles (`/circles`), Edit (`/edit`), then Notifications and Search as non link placeholders with the "coming later" tag. The layout already reads `x-pathname`.
- **`/home`** gets a link to `/business/new` (Req 5.10).
- **`proxy.ts`.** `APP_ROUTES = ["/home", "/onboarding", "/connections", "/circles", "/business", "/edit"]`. The existing prefix match covers sub paths such as `/circles/<uuid>`, and the redirect keeps the exact path in `next` (Req 5.6, 5.7). `isSafeReturnPath` accepts these same origin paths. A second condition adds `private, no-store` for signed in requests to a single handle shaped segment (Req 1.14).
- **`network-only.ts`.** `NETWORK_ONLY_PREFIXES` gets `/connections`, `/circles`, `/business`, `/edit`. `network-only.test.ts` gets four cases (Req 5.8, 17.6).
- **`robots.ts`.** `disallow` gets the same four prefixes (Req 5.9). Profile pages are not disallowed, so crawlers can read their `noindex`.

### 13. Translations

Keys are flat, quoted and present in both `en.ts` and `sw.ts`. The key set parity unit test and the save hook already guard that. New groups:

| Group | Used by |
|---|---|
| `nav.connections` | shell |
| `profile.*` (counts labels, "what I do", bio, category, location, edit links, `profile.error.bioLength`) | public page, edit forms |
| `relationship.button.*` (signIn, finishSetup, connect, follow, requestSent, withdraw, accept, decline, connected, remove, following, unfollow, confirmRemove) | button, lists |
| `relationship.error.*` (`notAllowed`, `exists`, `gone`, `changed`) | Error_Map |
| `connections.*` (title, section headings, empty states) | Requests_Screen |
| `circles.*` (title, create, name label, `allFollowers`, builtIn, labelSwitch, labelField, membersHeading, addMember, noCandidates, removalNote, allFollowersAuto, nothingToShare, confirmDelete, empty, `error.nameTaken`, `error.labelInvalid`, `error.notConnected`, notFound) | circle screens |
| `business.*` (create and edit titles, labels, `error.mustActAsPerson`, `error.limitReached` (English "You can manage up to 10 business pages.", with a natural Swahili equivalent for Dominic's review), `mustActAsPerson` explanation, `switchToPerson`, `error.cityLength`, `error.categoryLength`, `handleChange.title`, `.body`, `.confirm`, `.cancel`) | business screens |
| `edit.*` (title, tags label and help, `error.tags`, saved, viewPage) | person edit |
| `common.save`, `common.cancel`, `common.confirm` | dialogs and forms |

The pull request lists every new Swahili string with key and English text for Dominic (Req 16.4). The second native speaker check in `docs/LEGAL.md` stays open.

### 14. Property tests to run once before the pull request

The Property_Suite takes hours. The policy change affects only the `authenticated` insert policy on `profiles`, and the property harness inserts every fixture business as the table owner (`insertBusiness` in `tests/property/arbitraries.ts` runs before `set local role`), which bypasses that policy. Dominic decided to run all seven files anyway (Req 20.8). They are in `tests/property/`:

| File | Why it is on the list |
|---|---|
| `relationships.property.test.ts` | Calls the three RPCs as `authenticated` with acting profiles, creates businesses, and holds Property 7 (business never starts a relationship with a person). The most relevant file. |
| `circle-access.property.test.ts` | Business all followers circles, follows, circle membership. |
| `circle-privacy.property.test.ts` | Circle reads and relationship removal cleanup. The seventh file. |
| `visibility.property.test.ts` | Creates businesses and follows. |
| `search.property.test.ts` | Creates businesses and their details. |
| `story-label.property.test.ts` | Creates a business owner with an all followers circle. |
| `status-replacement.regression.test.ts` | Creates a business and an all followers share. |

Not run: `top8`, `view-as`, `canary`, `runs` (no business creation or relationship writes by the acting path).

**How they run.** In groups, for example `npx vitest run tests/property/relationships.property.test.ts tests/property/circle-access.property.test.ts`, then the next group, so a long run does not hold one terminal for hours. A file that times out is run again alone (`npx vitest run tests/property/<file>`) and its clean result goes into the pull request (Req 20.9). A failing file is fixed at its cause, never weakened (Req 20.10).

### 15. Decision records

`docs/decisions/009-relationship-button.md` (Req 2.22). Outline:

- **Context.** The profile page must show one of nine states. The rules span viewer, acting profile, managed pages, profile types and the relationship row. They must not be copied into components.
- **Decision.** One pure function `decideButton`, first match wins, with the table above. The database masks `declined` to `pending`, and the function also treats an outgoing `declined` as `request_sent`. The page and the client component only render the result.
- **Consequences.** The table is tested with fast-check. A new state needs one row and one render case. TypeScript never decides who may connect. The database guards still reject illegal requests, and their messages map to translated keys.

`docs/decisions/010-create-business-definer-and-closed-insert-path.md` (decision g2 and j, Req 21.2). Outline:

- **Context.** An insert policy sees only `auth.uid()`, not the profile being acted as, so it cannot enforce "a business is created only while acting as your own person profile" (decision i). A two step client write could also leave a business without details.
- **Decision.** `public.create_business`, `SECURITY DEFINER`, `search_path = ''`, checks `acts_as` and the person type before inserting, relies on the existing triggers for owner row and all followers circle, grants execute to `authenticated` only, and refuses when the login already controls 10 businesses. Then `profiles_authenticated_insert` allows only `type = 'person'`.
- **Consequences.** Every future way to create a business (import, admin screen) must call the function or use the secret key. The advisor warning count for `authenticated` functions rises from 27 to 28. Migration 2 and 3 are approved separately and applied in that order. The immutability trigger already stops a person from being updated into a business.

### 16. Advisor baseline

After Migration 1 the security advisor shows the Advisor_Baseline (6 `anon`, 27 `authenticated` function warnings, leaked password protection). After Migration 2 and Migration 3 it shows 6 and 28, because `create_business` is an `authenticated` executable definer function, like the other write RPCs. Nothing else is new. When Migration 2 is applied, the count changes from 27 to 28 in these files, in the same commit as that migration: `AGENTS.md` ("When a task is done"), `docs/SECURITY.md` (the 33 warning total becomes 34), `docs/DATABASE.md` (step 3 of the workflow and the function list), and `PROGRESS.md` (Req 18.13, 18.14).

## Data Models

No tables change. The new migrations add one function and rows of reserved words, and alter one policy.

### Migrations

| Order | File name | Content |
|---|---|---|
| 1 | `<timestamp>_reserve_connections_and_business_handles.sql` | insert two reserved words |
| 2 | `<timestamp>_create_business_function.sql` | the function in section 7 |
| 3 | `<timestamp>_close_direct_business_insert.sql` | the policy change in section 8 |

Each one goes through the Migration_Workflow: `apply_migration`, `supabase migration fetch --yes`, advisors, `supabase gen types typescript --linked > src/lib/supabase/types.ts`, then commit. The types change after Migration 2 (a new `create_business` entry under `Functions`). Migration 2 and 3 are applied only after Dominic approves each.

### Existing database objects this spec uses

| Object | Used for |
|---|---|
| `profiles` (14 granted columns) | public page, person and business edit |
| `business_details` | category read and write |
| `my_profiles()`, `acts_as()` | acting context, `create_business` |
| `request_relationship`, `respond_to_connection`, `remove_relationship`, `my_relationships`, `relationship_counts` | all relationship reads and writes |
| `circles`, `circle_members` and their policies and column grants | circle screens |
| `private.relationships_after_delete` | circle cleanup |
| `private.profiles_after_insert` | owner row and all followers circle |

### TypeScript types

Key types are `ButtonViewer`, `ButtonPage`, `ButtonRelationship`, `ButtonState` (section 2), `RelationshipRow` and `Grouped` (section 4), and the Error_Map result:

```ts
export type DbErrorResult =
  | { kind: "field"; field: string; key: StringKey }
  | { kind: "message"; key: StringKey }
  | { kind: "alreadyDone" }
  | { kind: "redirectHome" }
  | { kind: "generic"; key: StringKey };
```

`field` is new on `field` results. The onboarding action already reads `mapped.key`, so it keeps working, and `message` and `generic` fall through to its form error branch.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

**Reflection.** The prework found ten properties over pure TypeScript and four over database behavior. Redundancy removed: "business never offered a start on a person page" and "no button on own or managed page" and "signed out and needs setup win" are one precedence property (Property 1). The declined and pending equivalence in the button and in the grouping are one property (Property 2). The tag round trip and idempotence are one property (Property 6). Database behavior (atomic creation, silence, closed insert path) uses pgTAP, table driven. Those are not fast-check properties because they need a real transaction, and 100 random iterations would cost real database calls without finding more than the enumerated failure points.

### Property 1: Precedence and no offer

*For any* viewer, page, managed profile ids and relationship, `decideButton` returns `sign_in` when the viewer is signed out, otherwise `finish_setup` when the viewer is not onboarded, otherwise `none` when the page id is in the managed ids, otherwise `none` when the acting profile is a business and the page is a person. For an onboarded viewer on a page that is not managed and where the acting profile is a business and the page is a person, the result is never `connect`, `follow` or `respond`.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.13, 2.14, 2.15, 2.16, 2.17, 2.18**

### Property 2: A declined request looks like a pending one to the sender

*For any* onboarded viewer and same type page, an outgoing connection with status `declined` gives the same result as one with status `pending`, namely `request_sent`. *For any* list of relationship rows, `groupRelationships` places an outgoing connection with status `declined` and one with status `pending` in the same group, and no group exposes a declined outgoing status.

**Validates: Requirements 2.9, 3.10, 4.5**

### Property 3: The decision table is total and matches the model

*For any* onboarded viewer on a page that rows 1 to 4 do not match, `decideButton` returns exactly one state, and it equals the state of an independent reference table over (acting type, page type, relationship type, direction, status): person on business gives `following` for a follow and `follow` otherwise, same type gives `connected`, `request_sent`, `respond` or `connect` as in section 2.

**Validates: Requirements 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12**

### Property 4: Grouping partitions the rows

*For any* list of relationship rows and acting type, every row appears in exactly one group of `groupRelationships` or is dropped, a row is dropped only when it is an incoming declined connection, and the follower group is non empty only for business rows of type `follow` with direction `incoming`.

**Validates: Requirements 4.2, 4.3, 4.4, 4.5**

### Property 5: Error mapping is total and never leaks database text

*For any* error object with any code and message, `mapDbError` returns one of the five result kinds, every `key` it returns is a key of the string catalogue, and no returned value contains the input message. *For any* status context, `relationship.exists` maps to the same key. `relationship.not_found` and `relationship.profile_not_found` map to the same key. An unlisted error maps to `error.generic`.

**Validates: Requirements 3.11, 3.12, 3.13, 3.14, 12.13, 13.11**

### Property 6: Tag parsing satisfies the tag rule and is stable

*For any* raw tag string, if `personSchema` accepts it the result has at most 20 tags, each 1 to 40 characters, lowercase, trimmed and distinct, in first seen order. *For any* accepted result, joining it with commas and parsing it again returns the same list.

**Validates: Requirements 15.4, 15.5, 20.2**

### Property 7: The member label is never shown while the switch is off

*For any* stored label (null, empty or text) and any switch value, `shownLabel(false, label)` is null, and `shownLabel(true, label)` is the label only when it has non blank text. *For any* stored label and fallback name, `prefillLabel` returns the stored label when it has non blank text and the fallback otherwise, and the result is never empty when the fallback is not empty.

**Validates: Requirements 8.2, 8.3, 8.4, 8.9, 11.5**

### Property 8: The member picker offers exactly the eligible profiles

*For any* relationship rows, acting type and member set, `pickCandidates` returns the rows that are accepted connections, plus rows of type `follow` when the acting profile is a business, and none whose profile is already a member.

**Validates: Requirements 9.2**

### Property 9: The handle gate

*For any* string, `normaliseHandle` returns the lowercased string when that string matches the handle pattern, and `null` otherwise. The page runs the database lookup only for a non null result.

**Validates: Requirements 1.2, 1.3**

### Property 10: Business creation is all or nothing (pgTAP, table driven)

For each failure point (category too long, display name too long, bio too long, city too long, reserved handle, duplicate handle, bad handle format, acting profile not controlled, acting profile a business, business limit reached), a call to `public.create_business` raises its error and leaves the row counts of `profiles`, `business_details`, `profile_managers` and `circles` unchanged. For a successful call, it creates exactly one profile, one details row, one owner row for the caller and one all followers circle.

**Validates: Requirements 12.5, 13.4, 13.5, 13.6, 13.8, 13.9, 13.17, 13.19, 13.20, 13.21, 13.23**

### Property 11: Circle actions are silent (pgTAP)

For each circle action (create, rename, label on, label off, add member, remove member, delete), the `notifications` row count for every profile is unchanged.

**Validates: Requirements 10.1, 10.2**

### Property 12: No path starts a business except `create_business` (pgTAP)

For an `authenticated` login, a direct insert of a `business` profile fails with `42501`, an update that sets `type` to `business` fails with `profile.immutable`, and a `person` insert still succeeds.

**Validates: Requirements 13.12, 19.1, 19.3, 19.4, 19.5, 19.9, 19.10**

Existing properties from Spec 00 remain the proof that no circle private name reaches a non owner (`circle-privacy` and `09_circle_privacy`) and that a business never starts a relationship with a person (Property 7 in `relationships.property.test.ts`). This spec adds no data path to them, and the unit test `silence.test.ts` checks that the public page code does not import circle code.

## Error Handling

- **Expected failures** return a typed result and a translated message. The action never throws for bad input, a rule refusal or a missing row.
- **Unexpected failures** are logged with `logDbError(scope, error)` (scope and `error.code` only) and shown as `error.generic`.
- **Raw database text** is never shown. The Error_Map returns keys only.
- **Missing and hidden pages** share one `notFound()` call, so the response is the same.
- **Forms.** Field errors show next to their field (`handle`, `displayName`, `bio`, `city`, `category`, `tags`, `privateName`, `memberLabel`). Rule errors show as a form message with `role="alert"`.
- **Unauthenticated writes.** An action called without a session finds no acting context and returns `error.generic`. The RPCs and policies would reject it as well.
- **Stale screens.** A request answered elsewhere gives `relationship.error.gone` or `relationship.error.changed`, and the screen re-renders after `revalidatePath`.

## Testing Strategy

PBT applies to the pure logic: the button function, grouping, candidate picking, label rules, tag parsing, handle gate and Error_Map. It does not apply to pages, forms, navigation, migrations and policies. Those use example tests, pgTAP and Playwright.

**Property tests (Vitest and fast-check).** One test per property above, in the file next to the code (`button-state.test.ts`, `group.test.ts`, `label.test.ts`, `schema.test.ts`, `errors.test.ts`, `handle.test.ts`). Each runs at least 100 iterations (`{ numRuns: 100 }`) and carries the tag `Feature: 02-connections-circles, Property N: <text>`. fast-check is already a dependency. These are quick unit tests (project `unit`, `npm test`), not part of the hours long Property_Suite.

**Example unit tests.** Zod schemas with the boundary values of Req 20.1 and 20.2 (blank, 50 and 51, 80 and 81, 1000 and 1001, 20 and 21 tags, 40 and 41 character tags); every Error_Map row of sections 3, 5, 7 and 11, including `PT422 business.limit_reached` (Req 20.11); `network-only.test.ts` cases for the four prefixes; `silence.test.ts` (source tree import check, circle href takes a uuid); the string catalogue parity test already present.

**pgTAP.** `18_create_business` (with the business limit case), `19_profiles_insert_policy`, `20_circle_silence` (new); `01_schema`, `02_security_definer`, `04_business_managers`, `17_terms_acceptances` (edited). Run the touched files only, in groups, because a full `supabase test db --linked` can trip the pooler circuit breaker for files 10 to 16. Every file ends in `rollback`.

**Property_Suite (one time, before the pull request).** The seven files in section 14, in groups, with a timed out file re run alone (Req 20.8 to 20.10).

**Playwright (360 px and 1440 px).**
- `/amina` and `/kahawacorner` render (seeded cast, Req 20.12).
- A missing handle, an invalid format (`/ab`) and a reserved word that has no route (for example `/admin` or `/help`) give the same Not_Found_Page and status. `/terms` is a real page and is not used for this check.
- A signed out visitor sees "Sign in to connect" and its link carries `next=/<handle>`.
- `/connections`, `/circles`, `/circles/<uuid>`, `/business/new`, `/business/edit` and `/edit` redirect a signed out visitor to `/sign-in?next=<path>`.
- Signed in connect and accept flow: **skipped.** Seeded demo logins use email sign in links, and the secret key may not be used in test code outside `supabase/seed/`, so no login can be created without exposing a secret. The reason goes in `DEVLOG.md` and the pull request (Req 20.17).

**Final checks (Req 20.18).** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the touched pgTAP files and both advisors at the New_Advisor_Baseline. Then privacy-reviewer, security-reviewer and design-reviewer.

## Notes for Dominic

1. **Decided: `04_business_managers.test.sql` gets one plain setup statement.** `create_business` also inserts a `business_details` row, so a `delete from public.business_details ...` follows the `olivia_cafe` creation. Mark's insert assertion stays unchanged (Req 19.12).
2. **Decided: `02_security_definer.test.sql` changes** (definer list 28 to 29, `authenticated` allowlist 27 to 28) and is named in Req 19.14 and 20.6.
3. **Decided: `20_circle_silence.test.sql` is kept** and named in Req 10.5 and 20.6.
4. **Decided: the `temp_biz` check stays meaningful and uses `create_business`** (Req 19.13).
5. **Decided: all seven Property_Suite files run once**, in groups, with a timed out file re run alone and its clean result recorded in the pull request (Req 20.8 to 20.10).
6. **Decided: a login may control at most 10 business pages** (decision k, Req 13.21 to 13.23). The count is not strictly safe against two parallel calls by the same login (see section 7); that is acceptable for a soft limit.
7. **Decided: no signed in E2E test.** Reason in section Testing Strategy (Req 20.17).
8. **Two writes in the business edit** (profile, then details). Acceptable because a retry is safe; a single update function would be a later improvement.
9. **Embed syntax.** The member query uses the PostgREST embed `profiles!member_profile_id(...)`. The first build after type regeneration confirms it. If the generated types disagree, the fallback is a second `profiles` select by id list.
