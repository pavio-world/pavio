# Implementation Plan: Notifications (Spec 07)

## Overview

TypeScript on Next.js and Supabase. The order follows the brief: branch, pure logic, queries, mark read actions, screen, header count and navigation, view recording, translations and the Privacy line, caching and routes, tests, documents, reviews, pull request.

This spec adds no database migration, no new notification type, no realtime, no email or push. It has no Correctness Properties section, so it has **no property based tests and no fast-check**. Every test is an example based Vitest test, the silence test, a pgTAP run of existing files, or Playwright.

Conventions that apply to every task:

- Each core task ends with `npm run typecheck` and `npm test` clean (plus `npm run lint` when UI changes), then one atomic Conventional Commit staged by path (git.md), then a short `DEVLOG.md` entry (structure.md rule 5). Push the branch `spec/07-notifications` after each completed top-level task.
- Every UI task adds its English and Swahili keys together as it goes (same keys in `en.ts` and `sw.ts`). Task 8 audits them and lists the Swahili strings.
- Notification code names no secret key, no admin client, and logs only error names or codes. Every `<Link>` has `prefetch={false}`.
- Do not run `tests/property/`. Do not add a migration. If a real gap needs one, STOP and tell Dominic first.
- Tasks marked **(Dominic)** stop and wait for him. Never edit `.env` files, never touch `supabase/seed/`, run a seed, or call a private function on the hosted project without his approval. Never print a credential.

## Tasks

- [x] 1. Branch and baseline
  - [x] 1.1 Confirm Spec 06 is merged and create the branch
    - Check with git that Spec 06 is merged into `main`. If not, STOP and tell Dominic (Requirement 21.1).
    - Update local `main`, then create `spec/07-notifications` from it.
    - Run `npm run build` and save the route table and first load JS to a scratch note for the comparison in task 12.4.
    - Confirm `notifications` is already a reserved handle (migration `20261125195133_create_lookup_tables.sql`) and that `reserved-handles.test.ts` passes with no edit.
    - _Requirements: 21.1, 13.4_

- [x] 2. Pure logic (no React, no I/O)
  - [x] 2.1 Constants and Cursor in `src/features/notifications/`
    - `constants.ts` (or top of `view-model.ts`): `KNOWN_TYPES` (the six values), `PAGE_SIZE = 20`, `BADGE_CAP = 9`.
    - `cursor.ts`: `parseCursor` (strict timestamp and uuid match via `uuidSchema`, returns `null` on any problem including an array value), `cursorOf` (keeps the raw microsecond `created_at` string, never through `Date`), `cursorFilter` (`created_at.lt.<ts>,and(created_at.eq.<ts>,id.lt.<id>)`).
    - `cursor.test.ts`: valid value, missing part, bad timestamp, bad uuid, array, injection text such as `x),or(`, `cursorOf` round trip, and `cursorFilter` semantics run against an in memory list sorted by `created_at desc, id desc` including rows with equal `created_at`.
    - _Requirements: 1.4, 1.6, 1.12, 1.13, 2.12, 15.9_

  - [x] 2.2 Formatting helpers in `format.ts`
    - `formatWhen(iso, lang)` with `Intl.DateTimeFormat`, `timeZone: "Africa/Nairobi"`, `sw-KE` or `en-GB`. `formatWeekDate("YYYY-MM-DD", lang)` formats as a calendar date with `timeZone: "UTC"`. `badgeOf(n)` returns `null` for 0 or `null`, the digit for 1 to 9, `"9+"` for 10. A local `fillVars` that replaces `{n}`, `{start}`, `{end}`. Do not import from `src/features/view-as`.
    - `format.test.ts`: 20:59 UTC and 21:00 UTC straddle Nairobi midnight in both languages; `badgeOf` for 0, 1, 9, 10; the Count_Badge label and the weekly sentence for counts 0, 1, 2 and 25 in English and Swahili, including each Swahili form used ("mara moja", "mara 5", "Arifa moja haijasomwa", "Arifa 2 hazijasomwa", "Zaidi ya arifa 9 hazijasomwa"); week dates are not shifted.
    - _Requirements: 2.4, 6.3, 6.4, 6.5, 10.1, 10.2, 14.2, 14.5, 15.2, 15.3, 15.4_

  - [x] 2.3 Notification_View_Model in `view-model.ts`
    - `buildRow(n, cards, actingHandle)` per design section 3: unknown type returns `null`; guarded read of `data` (never throws on a non object, empty or partial value); actor from the current card first, snapshot fallback, neutral row (`name: null`, no avatar, no link) when neither is usable; handle checked against `^[a-z][a-z0-9_]{2,29}$` before it becomes a target; weekly row has no actor, uses `weeklyOne` for count 1 and `weeklyOther` otherwise, is left out when `count` is not a finite integer above 0, and drops `weekRange` when a date is invalid.
    - Targets: `/connections`, `/<handle>`, `/vouches?tab=received`, own page or `/search`. The output carries no vouch text, circle word or other `data` field. The function reads no database and no request and does not call `new Date()`.
    - `view-model.test.ts`: the six types with a current card and with a snapshot only; neutral row; unknown type; non object, empty and partial `data`; weekly with count 1, 2, large, 0, `"3"`, `1.5` and bad dates; each target including a bad snapshot handle; the output fields are exactly the allowed list.
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.1, 3.2, 3.3, 3.4, 3.5, 10.1, 10.3, 10.4, 11.5, 11.6, 11.9, 11.10, 15.1_

  - [x] 2.4 String keys needed by the pure logic
    - Add the `notifications.*` keys from design section 9 (title, empty, loading, error, someone, new, older, markAll, markError, the five type sentences, weeklyOne, weeklyOther, weekRange, unreadOne, unreadOther, unreadMany) to `src/config/strings/en.ts` and `sw.ts` with identical keys. Swahili follows noun class agreement and is not copied from the English pair. Keep the list of Swahili strings for task 8.2.
    - Run the parity check. `nav.notifications` already exists.
    - _Requirements: 14.1, 14.2, 14.4, 14.5_

- [x] 3. Queries
  - [x] 3.1 `queries.ts` (server only)
    - `listNotifications(actingId, cursor)`: selects only `id, type, actor_profile_id, data, read_at, created_at` from `notifications`; filters `recipient_profile_id = acting` and `type in KNOWN_TYPES`; orders `created_at desc` then `id desc`; `limit PAGE_SIZE + 1`; adds `.or(cursorFilter(cursor))` when a Cursor exists; returns `{ ok, rows, hasMore }` and `{ ok: false }` on error after `logDbError` (code only).
    - `getUnreadCount(actingId)`: one query, `select("id")`, Acting_Profile, Known_Types, `read_at is null`, `limit BADGE_CAP + 1`; returns the row count, or `null` on error.
    - Names no table other than `notifications`, never selects `reference_id`, and never reads `content_items`, `circles`, `circle_members`, `vouches` or `profile_views`.
    - `queries.test.ts` with a recording fake of the Supabase builder and two example profiles: filters are exactly the Acting_Profile and the six types; the unread query adds `read_at is null` and the limit; a Cursor adds the `or` filter; `hasMore` is true only when the extra row came back; an error returns `{ ok: false }` or `null` and logs no message.
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.9, 1.12, 2.12, 6.2, 6.10, 11.1, 11.2, 11.8, 15.7, 15.9_

  - [x] 3.2 Check the keyset filter text once against the hosted project **(Dominic)**
    - With a read only signed in query (or a seeded demo login that exposes no secret), confirm the PostgREST `or(... and(...))` text with a `+00:00` timestamp pages correctly. If no login exists, record the skip and the reason in `DEVLOG.md` and in the pull request. Do not seed or write data.
    - _Requirements: 1.12, 17.7_

- [x] 4. Mark read actions
  - [x] 4.1 `actions.ts` (`"use server"`)
    - `markAllRead()`: Acting_Profile from `getActingContext()` (never from input), `createClient()` of the user, `update({ read_at })` filtered by `recipient_profile_id`, `type in KNOWN_TYPES` and `read_at is null`; `revalidatePath("/", "layout")` on success; translated generic error and a code only log on failure.
    - `openNotification(formData)`: `id` through `uuidSchema`; `to` must match the closed shape `^/(connections|search|vouches\?tab=received|[a-z][a-z0-9_]{2,29})$`; update only `read_at` where `id`, `recipient_profile_id` and `read_at is null` match; another profile's id, an unknown id and an already read row update zero rows with the same neutral result; a bad `id` or `to` redirects to `/notifications` and writes nothing; a failed update is logged by code and still redirects; `revalidatePath("/", "layout")` then `redirect(to)`.
    - No GET route, no secret key, no admin client, no cacheable response body.
    - _Requirements: 5.1, 5.2, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 13.5_

  - [x] 4.2 Unit tests for the actions
    - `actions.test.ts` with a mocked client, mocked `redirect` and `revalidatePath`: filters are the Acting_Profile and Known_Types; a non uuid id and a bad `to` write nothing; another profile's id gives the same result as a missing id; calling twice records the same filters and never moves `read_at`; an Unknown_Type row is never touched by mark all; `revalidatePath` is called once; no admin import.
    - _Requirements: 5.2, 5.6, 5.7, 5.8, 5.10, 5.11, 15.5, 15.9_

- [x] 5. Notifications screen
  - [x] 5.1 Row and Mark all components
    - `notification-row.tsx` (server component): `InitialsAvatar` or a neutral round placeholder for the weekly and neutral rows, name in `<strong>`, the sentence, the optional week range line, `formatWhen` time, and a visible text Unread_Marker "New" with a dot. An unread row with a target is a `<form action={openNotification}>` with hidden `id` and `to` and one submit button holding the row; a read row with a target is `<Link prefetch={false}>`; a row with no target is plain text. Every interactive element is `min-h-11`.
    - `mark-all-button.tsx` (client, `useTransition`, like `relationship-button.tsx`): calls `markAllRead`, shows `notifications.markError` on failure, hidden when nothing is unread.
    - _Requirements: 2.3, 3.5, 3.6, 3.7, 5.3, 5.4, 5.5, 5.9_

  - [x] 5.2 Page and loading state
    - `src/app/(app)/notifications/page.tsx`: read Acting_Profile and language, redirect to `/onboarding` without a context, `parseCursor(sp.before)`, `listNotifications`, one `getCardProfiles` call for the shown actor ids, `buildRow` with null rows dropped, render title, Mark all button, ordered list, empty state, error state (`role="alert"`, no database detail) and the "Older" `<Link prefetch={false}>` built from the last shown row when `hasMore`. `robots: { index: false, follow: false }`. Reads the Acting_Profile on every request so the profile switcher shows the right list.
    - `loading.tsx` with the translated loading line.
    - _Requirements: 1.1, 1.2, 1.5, 1.6, 1.7, 1.8, 1.9, 1.11, 1.12, 1.13, 2.8, 13.1_

  - [x] 5.3 Screen behaviour tests
    - Example tests for the page logic that can run in Vitest: an Unknown_Type row is left out of the rendered rows, a malformed `before` gives the first page, the Older link carries the Cursor of the last shown row, the query is called with the Acting_Profile id of each of two example profiles.
    - _Requirements: 1.2, 1.6, 1.13, 15.7, 15.9_

- [x] 6. Header count and navigation
  - [x] 6.1 Count_Badge in `src/app/(app)/layout.tsx`
    - Move `nav.notifications` from `MORE` into the main `NAV` row with `href: "/notifications"` and `prefetch={false}`, remove its "coming later" placeholder use.
    - After `getActingContext()` succeeds, call `getUnreadCount(ctx.acting.profileId)` for the Acting_Profile only. Show `badgeOf(n)` in an `aria-hidden` span and the label in an `sr-only` span (`notifications.unreadOne`, `unreadOther`, `unreadMany`). A failed count renders the link without a badge and never fails the layout. Keep `min-h-11` and check the header at 360 px.
    - Confirm `markAllRead`, `openNotification` and the relationship actions revalidate the layout; leave the stale count after a client side navigation as designed (design section 6 table).
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11_

- [x] 7. View recording
  - [x] 7.1 `record-view.ts`
    - `shouldRecordView({ viewer, pageProfileId, prefetch })` (pure): returns `{ viewerId: viewer.actingId }` only for an onboarded viewer, no prefetch and a page not in `viewer.managedIds`; otherwise `null`.
    - `recordView(supabase, viewerId, pageProfileId)`: `rpc("record_profile_view", { p_viewer, p_viewed })` through the user's client. `PT422` with `profile_view.own_page` returns quietly. Any other error is logged with `logDbError` (code only). The whole body is in `try/catch` and logs only `error.name` on a throw. It returns nothing and never throws. This is the only source file that names the RPC.
    - _Requirements: 7.1, 7.2, 7.4, 7.5, 8.1, 8.2, 8.3, 8.5, 8.9, 8.10_

  - [x] 7.2 Wire the recorder into the profile page
    - In `src/app/(public)/[handle]/page.tsx`, just before the `return`, after `notFound()` has been passed: `const rec = shouldRecordView(...)`; when set, `const supabase = await createClient()` during render, then `after(() => recordView(supabase, rec.viewerId, profile.id))` (`after` from `next/server`). Nothing in the callback calls `cookies()` or `headers()`. The viewer id is the Acting_Profile from `getActingContext()`.
    - Add nothing under `src/features/view-as`, `src/app/(app)/view-as`, search code or `src/app/(public)/p`. The existing view as Silence_Test must still pass.
    - _Requirements: 7.1, 7.3, 7.7, 8.4, 8.6, 8.7, 8.8, 8.9_

  - [x] 7.3 Recorder tests
    - `record-view.test.ts`: `shouldRecordView` input table (signed out, not onboarded, own page, managed page, prefetch, onboarded viewer on another profile, business Acting_Profile); `recordView` with a fake client for success, `own_page` swallowed and not logged, any other error logged by code, and a throw that logs only the error name; a spy on `console.error` proves no message, handle or name is printed.
    - Run `src/features/view-as/silence.test.ts` and confirm it passes with no edit.
    - _Requirements: 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 8.5, 8.10, 11.8, 15.6, 16.5_

- [x] 8. Translations and the Privacy line
  - [x] 8.1 Privacy page line
    - Add the section id `visibility` to `SECTIONS.privacy` after `data` in `LegalPage`, with `legal.privacy.visibilityHeading` and `legal.privacy.visibilityBody` in English and Swahili (signed in visits are visible to the page owner, for a person page and for a business acted as). Do not change `site.legal.privacyVersion` (decided in task 13.4).
    - _Requirements: 9.1, 9.3_

  - [x] 8.2 Audit parity and list the new Swahili strings
    - Confirm every new key exists in `en.ts` and `sw.ts` and the parity hook passes. Write every new Swahili string into `.kiro/specs/07-notifications/swahili-strings.md` and into the `DEVLOG.md` entry, ready for the pull request. Check noun class agreement for the weekly count and the unread label. No hard coded product name, tagline or interface text in components.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [x] 8.3 Swahili review **(Dominic)**
    - Give Dominic the list and stop. Apply his corrections. The second native speaker check in `docs/LEGAL.md` stays open for launch.
    - _Requirements: 14.3_

- [x] 9. Caching and routes
  - [x] 9.1 Proxy, network-only and robots
    - `proxy.ts`: add `"/notifications"` to `APP_ROUTES` (signed out redirect to `/sign-in?next=%2Fnotifications` and `Cache-Control: private, no-store`).
    - `network-only.ts`: add `"/notifications"` to `NETWORK_ONLY_PREFIXES`.
    - `robots.ts`: add `"/notifications$"`, `"/notifications?"`, `"/notifications/"`.
    - Add one case per file to `proxy.test.ts`, `network-only.test.ts` and `robots.test.ts`. Confirm `reserved-handles.test.ts` passes unchanged.
    - _Requirements: 1.10, 13.1, 13.2, 13.3, 13.4_

- [x] 10. Checkpoint - feature complete
  - Ensure `npm run typecheck`, `npm test` and `npm run lint` pass, ask the user if questions arise.

- [ ] 11. Optional: inline Accept and Decline (cut first)
  - [ ]* 11.1 Inline answers on the `connection_request` row
    - Only if time allows. Call `getMyRelationships(acting)` once and only when the page has a `connection_request` row. Show Accept and Decline only while a relationship exists with `other_profile_id` equal to the actor, `type` `connection`, direction incoming and status pending. Buttons call the existing `respond` Server_Action (no second write path) and show an error through `mapDbError` on failure, keeping the row. When the request is no longer pending the row shows the plain sentence and its link. The row always links to `/connections`. Add `notifications.accept` and `notifications.decline` (or reuse the connection strings) in English and Swahili.
    - If cut, the row shows no button and keeps its link. Record the cut in `DEVLOG.md` and the pull request.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 22.1_

  - [ ]* 11.2 Tests for inline answers
    - Buttons appear only for an incoming pending connection from the actor; none for cancelled, declined, accepted or removed; `respond` is the only write path; an error keeps the row.
    - _Requirements: 4.1, 4.3, 4.4_

- [x] 12. Tests and verification
  - [x] 12.1 Silence_Test
    - `src/features/notifications/silence.test.ts`, scanning `src/features/notifications` and `src/app/(app)/notifications` (non test `.ts` and `.tsx`), in the style of the Spec 05 and 06 tests with a "rules fire on bad input" block and a "real files are clean" block. Fail on: `.from("<name>")` other than `notifications` or `profiles`; `.rpc("<name>")` other than `record_profile_view`; the words `content_items`, `item_circles`, `circle_members`, `private_name`, `member_label`, `show_member_label`, `story_views`, `profile_views`, `reference_id`, `circle_id`; an import of `@/lib/supabase/admin`, the word `admin`, `SUPABASE_SECRET` or `service_role`; `console.*` that prints `.message`; a `<Link` without `prefetch={false}`; `dangerouslySetInnerHTML`, `fetch(`, `localStorage`.
    - Two extra checks: `record_profile_view` appears in exactly one non test source file under `src`; `src/app/(public)/[handle]/page.tsx` has one `recordView(` and it is inside an `after(`.
    - The existing view as Silence_Test stays unchanged and passes.
    - _Requirements: 11.1, 11.2, 11.3, 11.8, 16.1, 16.2, 16.3, 16.4, 16.5, 8.4, 8.7, 8.8_

  - [x] 12.2 Playwright smoke tests (360 px and 1440 px)
    - Signed out `/notifications` redirects to `/sign-in?next=%2Fnotifications` with `Cache-Control: private, no-store`; the service worker does not cache `/notifications`; `/robots.txt` lists the three entries.
    - The signed in flow (Brian views Amina and requests, Amina sees the badge, opens and accepts, Brian sees the accepted row) runs only if a seeded demo login that exposes no secret exists through local or CI environment variables that are never printed or committed; otherwise record the skip and the reason.
    - _Requirements: 13.1, 13.2, 17.4, 17.5, 17.7_

  - [x] 12.3 Run the existing pgTAP files
    - Run `supabase test db --linked` for `12_signals.test.sql` and `20_circle_silence.test.sql` in groups (pooler circuit breaker note in `AGENTS.md`) and report the result. No new pgTAP file, because there is no migration. If this spec turns out to change a policy or function, STOP and ask Dominic.
    - _Requirements: 17.1, 17.2, 17.3, 21.5_

  - [x] 12.4 Full verification run
    - `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (compare with the task 1.1 baseline), `npm run test:e2e`, and the Supabase advisors; anything new against the baseline in `docs/SECURITY.md` is a finding. Do NOT run `tests/property/` and do not add property tests.
    - _Requirements: 17.3, 17.6, 15.8_

- [x] 13. Reports and decisions that need Dominic
  - [x] 13.1 Repeat notification report and decision **(Dominic)**
    - Read `relationships_guard_insert`, `relationships_after_insert` and `remove_relationship` again, report that follow, unfollow, follow again and request, cancel, request again each create a new notification, and the effect on the Unread_Count. Present the options (no change, one unread per actor, recipient and type, a time window, rate limit on unfollow and cancel) and stop. Add no migration, trigger change or App workaround until he approves one. If he approves a database fix, tell him the migration before applying it and add its pgTAP test.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 21.5_

  - [x] 13.2 Weekly job report **(Dominic)**
    - Run the three read only queries from the design (`cron.job`, `cron.job_run_details`, count of `weekly_search_appearances` rows) through Supabase MCP `execute_sql`. If the role cannot read the `cron` schema, give Dominic the queries to run in the SQL editor and wait for his result. Record the answer for the pull request. Change neither the job nor `private.send_weekly_search_summaries`.
    - _Requirements: 10.5, 10.6_

  - [x] 13.3 Demo steps for the six types **(Dominic)**
    - Read `supabase/seed/` read only and report which of the six Notification_Types already exist for the demo accounts. Write exact numbered steps for Dominic: (1) sign in as Brian and open Amina's page (`profile_viewed`); (2) as Brian press Connect (`connection_request`); (3) sign in as Amina, see the count, open Notifications; (4) Amina accepts on `/connections`, sign in as Brian (`connection_accepted`); (5) as Brian follow the cafe, switch to the cafe in the switcher (`new_follower` for the cafe only); (6) Brian vouches for Amina, Amina sees `vouch_received` with no vouch text; (7) the weekly summary cannot be made from the App: wait for Monday 05:00 UTC or run `select private.send_weekly_search_summaries();` himself in the SQL editor on `pavio`.
    - Do not touch `supabase/seed/`, run a seed or call the private function. Never print a credential. Stop and ask after writing the steps.
    - _Requirements: 18.1, 18.2, 18.3, 18.4_

  - [x] 13.4 Privacy version decision **(Dominic)**
    - Ask whether the Privacy text change bumps `site.legal.privacyVersion` (`2026-12-01`). Default is no bump, because a bump affects users who already accepted. Apply his answer and record it in the decision file.
    - _Requirements: 9.1, 19.4_

- [x] 14. Documents
  - [x] 14.1 Decision files 029 to 033
    - Highest existing is 028. 029 read state model (Mark all, one item on follow by form submit, never on render, prefetch or GET, closed set of `to` paths); 030 view recording with `after()` (why not render or a client action, client created before `after`, business viewer under its own name, one call per render); 031 rows from type and actor and keyset paging (current card first, snapshot fallback, neutral row, unknown types left out, raw microsecond Cursor); 032 unread count and refresh (bounded read of 10, "9+" cap, layout level, stale after client navigation); 033 repeat notifications (Dominic's decision from 13.1).
    - _Requirements: 19.4_

  - [x] 14.2 Update project documents
    - `docs/ARCHITECTURE.md` (route, view recording, count in the shell), `docs/SECURITY.md` (the route, view recording, silence rules), `docs/LEGAL.md` in one edit with all three items: viewer visibility, the retention gap for profile views and notifications (data inventory line and checklist item 7, still "Gap. Not decided"), and the decision that a browse without being seen switch is not in this spec; `docs/future-features.md` (email and push, browse without being seen switch, retention); `PROGRESS.md`; `DEVLOG.md`; `AGENTS.md` only if a command changed.
    - Check that an update of `docs/LEGAL.md` omits none of the three items.
    - _Requirements: 9.2, 9.4, 19.1, 19.2, 19.3_

- [x] 15. Reviews
  - [x] 15.1 Run privacy-reviewer
    - Scope: what a notification reveals, view recording and its exclusions, Acting_Profile filtering on top of RLS, caching, the actions and the `to` path check.
    - _Requirements: 20.1_

  - [x] 15.2 Run security-reviewer
    - Scope: the two Server_Actions, ids and paths from the client, the route, the recorder, secret key use, logging.
    - _Requirements: 20.1_

  - [x] 15.3 Run design-reviewer
    - Screenshots with all six types, read and unread, the empty state and the header count, light and dark, phone and desktop. Use demo data from task 13.3 if Dominic has created it; otherwise state which states could not be shown.
    - _Requirements: 20.1_

  - [x] 15.4 Fix every Critical and High finding
    - Re-run the affected checks, and a reviewer if a fix touches action, recorder or route code. Never cut view recording, the privacy checks or the reviews to save time.
    - _Requirements: 20.2, 22.2_

- [x] 16. Pull request
  - [x] 16.1 Open the pull request and stop **(Dominic merges)**
    - Confirm `git status` is clean and the branch is pushed. Open the PR `Spec 07: Notifications` into `main` with the headings Summary, Spec, Tasks completed, Database changes (none, advisor results), Tests, Reviews, Notes.
    - Include the new Swahili strings, the weekly job report (13.2), the repeat notification report and decision (13.1), what was cut (inline answers, grouping, older pages, if any), and the property suite statement: no property tests were added or run for this spec.
    - Do not merge. Ask Dominic to review and merge, then stop.
    - _Requirements: 20.3, 20.4, 20.5_

## Notes

- Tasks marked `*` are optional and can be skipped. Only the inline Accept and Decline tests and implementation are optional. Never skip view recording (task 7), the Acting_Profile filters, `no-store` and route entries (task 9), the Silence_Test (12.1), the Privacy line (8.1) or the three reviews (15).
- Cut list, first to last: 1 inline Accept and Decline (task 11); 2 grouping of views (not built, nothing to cut); 3 older pages (drop the Cursor, the "Older" link and `cursor.test.ts`, and keep the newest 20); 4 the Mark all button (the one item path and the count still work).
- Tasks that need Dominic: 3.2 (keyset check login), 8.3 (Swahili), 13.1 (repeat decision), 13.2 (weekly report), 13.3 (demo steps), 13.4 (privacy version), 16.1 (merge).
- The unit tests and the Silence_Test are example based. There is no fast-check, no `tests/property/` run and no new pgTAP file unless Dominic approves a migration.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.4"] },
    { "id": 3, "tasks": ["2.3"] },
    { "id": 4, "tasks": ["3.1"] },
    { "id": 5, "tasks": ["3.2", "4.1"] },
    { "id": 6, "tasks": ["4.2", "5.1"] },
    { "id": 7, "tasks": ["5.2"] },
    { "id": 8, "tasks": ["5.3", "6.1"] },
    { "id": 9, "tasks": ["7.1"] },
    { "id": 10, "tasks": ["7.2"] },
    { "id": 11, "tasks": ["7.3", "8.1"] },
    { "id": 12, "tasks": ["8.2", "9.1"] },
    { "id": 13, "tasks": ["8.3"] },
    { "id": 14, "tasks": ["10"] },
    { "id": 15, "tasks": ["11.1"] },
    { "id": 16, "tasks": ["11.2", "12.1"] },
    { "id": 17, "tasks": ["12.2", "12.3"] },
    { "id": 18, "tasks": ["12.4"] },
    { "id": 19, "tasks": ["13.1", "13.2", "13.3", "13.4"] },
    { "id": 20, "tasks": ["14.1", "14.2"] },
    { "id": 21, "tasks": ["15.1", "15.2", "15.3"] },
    { "id": 22, "tasks": ["15.4"] },
    { "id": 23, "tasks": ["16.1"] }
  ]
}
```
