# Implementation Plan: 02 Connections and Circles

## Overview

This plan builds the screens and server code for relationships, circles, business pages and person editing on top of the Spec 00 database and the Spec 01 shell, on the branch `spec/02-connections-circles`. It runs three migrations first, each described to Dominic and applied only after his approval, in this order: reserved handles, `create_business`, then the closed insert policy. It then adds the shared helpers, the public profile page with the pure `decideButton` function, the relationship actions, the Requests_Screen, the circle screens, the business and person screens, navigation and translations. The plan ends with the silence and Playwright tests, the seven Property_Suite files run once in groups, the documents, the three reviewers and the pull request.

Implementation languages: TypeScript (strict) with Next.js App Router and React for the app; SQL for the three migrations and the pgTAP tests.

Tasks marked **Needs Dominic** stop for his approval, his accounts or his merge. At such a task, do only the first step, show Dominic what he must decide, and wait for his answer before continuing. Never print or ask for a credential. Never edit `.env` or `.env.local`.

Every task ends with the **Close-out** in Notes. A task that touches the database also follows the **Migration_Workflow** in Notes. Every new interface string is added to `en.ts` and `sw.ts` together in the task that first uses it.

## Tasks

- [x] 1. Branch and working tree
  - [x] 1.1 Verify the branch and the clean state
    - Run `git branch --show-current` and confirm it prints `spec/02-connections-circles` (the branch already exists; do not create it)
    - Run `git status` and confirm the working tree is clean apart from the untracked `.kiro/specs/02-connections-circles/` files and `docs/kiro-prompts/02-connections-circles.md`; run `git log --oneline -3` and confirm the branch contains the merged Spec 01 work
    - Confirm the target is the project `pavio` (ref `tmglpalznmyonaynojyy`) and not `pavio-prod`
    - If anything else is modified or the branch differs, **Needs Dominic**: show `git status` and wait for his answer. Never stash, reset or discard
    - _Requirements: 21.5_

  - [x] 1.2 Commit the spec documents and push the branch
    - Stage `.kiro/specs/02-connections-circles/requirements.md`, `design.md`, `tasks.md` and `.config.kiro` by path; check `git diff --staged`; commit as `docs(kiro): add spec 02 connections and circles documents`
    - Ask Dominic in the same message whether to also commit `docs/kiro-prompts/02-connections-circles.md` as `docs(kiro): add spec 02 prompt`; do what he answers
    - Close-out: DEVLOG entry, PROGRESS.md update, `git push -u origin spec/02-connections-circles`
    - _Requirements: 21.1, 21.5_

- [x] 2. Reserved handles migration
  - [x] 2.1 **Needs Dominic:** describe the reserved handles migration and wait for approval
    - Do not write or apply anything yet. Show Dominic: the migration name `reserve_connections_and_business_handles`, the exact statement `insert into public.reserved_handles (word) values ('connections'), ('business');`, the reason (new top level routes `/connections` and `/business`; `circles` and `edit` are already reserved), and the test edits that go with it (`01_schema.test.sql` 31 to 33 words, `17_terms_acceptances.test.sql` plan 28 to 30)
    - **STOP** and wait for his approval of this one migration. One approval covers one migration only
    - _Requirements: 18.1, 18.9_

  - [x] 2.2 Write and apply the reserved handles migration with its test edits
    - Follow the Migration_Workflow with the name `reserve_connections_and_business_handles`; the insert must match the pattern that `src/lib/supabase/reserved-handles.test.ts` parses
    - Edit `supabase/tests/01_schema.test.sql`: the `set_eq` list gets `'connections'` and `'business'` (33 words), the description names the two new words, and the plan stays 73
    - Edit `supabase/tests/17_terms_acceptances.test.sql`: add the two words to the `unnest(array[...])` list so each is rejected with `PT422 profile.handle_reserved`, and raise the plan from 28 to 30
    - Run `supabase test db --linked supabase/tests/01_schema.test.sql supabase/tests/17_terms_acceptances.test.sql`; run `npm test` and confirm `reserved-handles.test.ts` passes with no code change (it discovers the new `connections` and `business` folders only after they exist, so also re-run it in task 13.2)
    - Advisors: security shows exactly the Advisor_Baseline (6 `anon`, 27 `authenticated` function warnings, leaked password protection) and nothing new
    - Commit: `db(profiles): reserve connections and business handles` (migration plus the two pgTAP edits); then `chore(profiles): regenerate supabase types` only if the types changed
    - Close-out
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.11_

- [x] 3. create_business migration
  - [x] 3.1 **Needs Dominic:** describe the create_business migration and wait for approval
    - Do not write or apply anything yet. Show Dominic: the migration name `create_business_function`; the signature `public.create_business(p_acting uuid, p_handle text, p_display_name text, p_category text, p_city text, p_bio text, p_dot_colour public.dot_colour) returns uuid`; `security definer`, `volatile`, `set search_path = ''`; the three checks that run before any insert (`acts_as(p_acting)` raising `PT403 acting.not_allowed`, acting profile must be a person raising `PT403 business.must_act_as_person`, Business_Limit of 10 raising `PT422 business.limit_reached`); that existing triggers add the owner row and the all followers circle; the grants (revoke from `public`, `anon`, `authenticated`; grant execute to `authenticated`); the pgTAP file `18_create_business.test.sql`; the `02_security_definer.test.sql` count change; and that the security advisor moves from 27 to 28 `authenticated` function warnings
    - **STOP** and wait for his approval of this migration, separately from the other two
    - _Requirements: 13.1, 13.2, 13.3, 18.7, 18.9_

  - [x] 3.2 Write and apply the create_business migration with its pgTAP test
    - Follow the Migration_Workflow with the name `create_business_function`, using the SQL in design section 7; no `exception` block; no `profile_managers` insert; no change to any existing policy, grant, trigger or function
    - Add `supabase/tests/18_create_business.test.sql` (`begin; select plan(n); ... rollback;`) with the blocks of design section 9: structure (definer, empty `search_path`, returns `uuid`, grants for `public`, `anon`, `authenticated`); success (profile of type `business` with null `owner_user_id`, exactly one owner row for the caller, one `business_details` row, one all followers circle, listed by `my_profiles()`); business acting as itself and as a managed business raises `PT403 business.must_act_as_person`; uncontrolled, random and null `p_acting` raise `PT403 acting.not_allowed`; table driven atomic failures (category 81, display name 81, bio 1001, city 81, reserved handle, duplicate handle, bad format) leave the counts of `profiles`, `business_details`, `profile_managers` and `circles` unchanged; `anon` call fails with `42501`; the limit case where a login with 9 businesses (one as `manager`) can create the 10th and the next call raises `PT422 business.limit_reached` with counts unchanged
    - Capture row counts as `postgres` into a temp table before each failing call and compare as `postgres` afterwards
    - Edit `supabase/tests/02_security_definer.test.sql`: the public definer `bag_eq` goes from 28 to 29 names (`create_business` added, comment and description say 29), the `authenticated` definer `bag_eq` goes from 27 to 28 names, the plan stays 60
    - Run `supabase test db --linked` for `18_create_business.test.sql` and `02_security_definer.test.sql`; advisors show the New_Advisor_Baseline (6 `anon`, 28 `authenticated`, leaked password protection) and nothing new; regenerate the types so `create_business` appears under `Functions`
    - In the same commit as the migration, replace the 27 with 28 and the 33 total with 34 where the baseline is stated: `AGENTS.md` ("When a task is done"), `docs/SECURITY.md`, `docs/DATABASE.md` (workflow step 3 and the function list) and `PROGRESS.md`
    - Commits: `db(profiles): add create_business function with pgtap tests` (migration, `18_create_business.test.sql`, `02_security_definer.test.sql`); `docs(kiro): record new advisor baseline of 28 authenticated warnings`; `chore(profiles): regenerate supabase types for create_business`
    - Close-out
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10, 13.13, 13.14, 13.15, 13.16, 13.17, 13.18, 13.19, 13.20, 13.21, 13.22, 13.23, 18.2, 18.12, 18.13, 18.14, 19.14_

- [x] 4. Insert policy migration
  - [x] 4.1 **Needs Dominic:** describe the insert policy migration and wait for approval
    - Do not write or apply anything yet, and do not start before task 3.2 is applied (Req 18.15). Show Dominic: the migration name `close_direct_business_insert`; the statement `alter policy profiles_authenticated_insert on public.profiles with check ((select auth.uid()) is not null and type = 'person');`; that no other policy, grant, trigger or function changes; the pgTAP file `19_profiles_insert_policy.test.sql` (direct business insert refused with `42501`, person insert still works, type update refused with `profile.immutable`); and the `04_business_managers.test.sql` setup edits (`olivia_cafe` and `temp_biz` through `create_business`, plus one `delete from public.business_details` after `olivia_cafe`, every assertion unchanged)
    - **STOP** and wait for his approval of this migration, separately from the create_business approval
    - _Requirements: 18.15, 18.16, 18.9_

  - [x] 4.2 Write and apply the insert policy migration with its pgTAP test and the 04 setup changes
    - Edit `supabase/tests/04_business_managers.test.sql` first, so it passes both before and after the policy change: the `olivia_cafe` `lives_ok` calls `public.create_business('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'olivia_cafe', 'Olivia''s Cafe', null, null, null, 'terracotta')` as Olivia; add one plain `delete from public.business_details where profile_id = (select id from public.profiles where handle = 'olivia_cafe');` straight after it while Olivia is still the owner; the `temp_biz` `do` block calls `create_business`, deletes the profile, then `set constraints all immediate; set constraints all deferred;`. Keep every assertion and the plan count unchanged
    - Add `supabase/tests/19_profiles_insert_policy.test.sql`: `pg_policies.with_check` contains `'person'` and not `'business'`; a direct `type = 'business'` insert by a login with a person profile raises `42501` and leaves no profile with that handle; a login without a person profile can still insert a person with `owner_user_id` equal to the login; an update setting `type = 'business'` on the owner's person profile raises `PT422 profile.immutable` and the type is still `person`
    - Follow the Migration_Workflow with the name `close_direct_business_insert`; run `04_business_managers`, `18_create_business`, `19_profiles_insert_policy` and `02_security_definer` pgTAP files; advisors show the New_Advisor_Baseline and nothing new
    - Commits: `test(profiles): create businesses through create_business in 04 setup`; `db(profiles): allow only person inserts on profiles with pgtap tests` (migration and `19_profiles_insert_policy.test.sql`)
    - Close-out
    - _Requirements: 13.12, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9, 19.10, 19.11, 19.12, 19.13, 18.17_

- [x] 5. Shared helpers
  - [x] 5.1 Add the uuid schema, the handle gate and the exported colours
    - Add `src/lib/validation.ts` with `uuidSchema = z.string().uuid()`
    - Add `src/features/profiles/handle.ts` with `normaliseHandle(raw)`: lowercase, then return it only when it matches `HANDLE_REGEX`, else `null`; export `HANDLE_REGEX` and `DOT_COLOURS` from `src/features/onboarding/schema.ts` if they are not exported yet, with no behaviour change
    - Add `src/features/profiles/handle.test.ts`: `Amina` becomes `amina`, `ab`, `1abc`, `a-b`, an empty string and a 31 character string return `null`, 3 and 30 characters pass
    - Commit: `feat(profiles): add uuid schema and handle gate`
    - Close-out
    - _Requirements: 1.2, 1.3, 3.3, 17.1_

  - [ ]* 5.2 Write the property test for the handle gate
    - **Property 9: The handle gate**
    - **Validates: Requirements 1.2, 1.3**
    - In `src/features/profiles/handle.test.ts`, with fast-check `numRuns: 100` and the tag `Feature: 02-connections-circles, Property 9`: for any string, `normaliseHandle` returns the lowercased string when it matches the pattern and `null` otherwise
    - Commit: `test(profiles): property test the handle gate`

  - [x] 5.3 Extend the Error_Map and add `logDbError`
    - Edit `src/lib/supabase/errors.ts` so `DbErrorResult` becomes the five kinds of design section "TypeScript types" (`field` with a `field` name, `message`, `alreadyDone`, `redirectHome`, `generic`), keeping the existing onboarding callers working
    - Add every row of the two Error_Map tables in design sections 3, 5, 7 and 11: the relationship errors (`acting.not_allowed`, `relationship.exists`, `relationship.not_found`, `relationship.profile_not_found`, `relationship.bad_transition`, `relationship.self`, `relationship.managed_page`, `relationship.business_to_person`, `relationship.follow_shape`, `relationship.connection_shape`, `relationship.only_target_responds`), the circle errors (`circles_owner_name_uq`, `circle.label_required`, `circles_member_label_length`, `circles_label_when_shown`, `circle.member_not_connected`, `circle.self`, `circle_members_circle_member_key` as `alreadyDone`, `circle.all_followers_fixed` as generic), and the business and person errors (`business.must_act_as_person`, `business.limit_reached`, `profiles_bio_length`, `profiles_city_length`, `business_details_category_length`, `profiles_what_i_do_valid`, plus the existing handle and display name rows)
    - Add `logDbError(scope, error)` that logs the scope and `error.code` only, never `error.message`
    - Add `src/lib/supabase/errors.test.ts`: one case per row above, `PT422 business.limit_reached` maps to `business.error.limitReached`, `relationship.not_found` and `relationship.profile_not_found` map to the same key, an unknown error maps to `error.generic`, and no result contains the input message
    - Add the keys these rows need to `en.ts` and `sw.ts`: `relationship.error.notAllowed`, `.exists`, `.gone`, `.changed`, `circles.error.nameTaken`, `.labelInvalid`, `.notConnected`, `business.error.mustActAsPerson`, `.limitReached` ("You can manage up to 10 business pages."), `.cityLength`, `.categoryLength`, `profile.error.bioLength`, `edit.error.tags`
    - Commits: `feat(profiles): extend database error map for spec 02`; `test(profiles): unit test every error map row`
    - Close-out
    - _Requirements: 3.11, 3.12, 3.13, 3.14, 6.6, 8.8, 9.6, 9.7, 11.6, 12.8, 12.9, 12.10, 12.11, 12.12, 12.13, 12.17, 13.11, 15.10, 15.11, 15.12, 16.1, 16.6, 17.2, 20.3, 20.11_

  - [ ]* 5.4 Write the property test for the Error_Map
    - **Property 5: Error mapping is total and never leaks database text**
    - **Validates: Requirements 3.11, 3.12, 3.13, 3.14, 12.13, 13.11**
    - In `src/lib/supabase/errors.test.ts`, with fast-check `numRuns: 100`: for any code and message, `mapDbError` returns one of the five kinds, every returned key is a key of the string catalogue, and no returned value contains the input message
    - Commit: `test(profiles): property test error map totality`

  - [x] 5.5 Add `InitialsAvatar` and `ConfirmDialog`
    - Add `src/components/initials-avatar.tsx`: a circle in the profile's dot colour showing the first letters of the display name, using a lookup object of literal Tailwind classes (`bg-dot-terracotta` and the other five) so the classes are generated; decorative, with the name as text next to it
    - Add `src/components/confirm-dialog.tsx` (client component) on the native `<dialog>` element with `showModal()`, translated title, body, confirm and cancel text passed as props, focus returned to the opener, and Escape to cancel; no new package
    - Add `common.save`, `common.cancel`, `common.confirm` to both string files if they are missing
    - Commit: `feat(profiles): add initials avatar and confirm dialog components`
    - Close-out
    - _Requirements: 1.8, 1.10, 3.8, 6.4, 14.7_

- [x] 6. Relationship button decision
  - [x] 6.1 Add the pure `decideButton` function with its tests
    - Add `src/features/relationships/button-state.ts` with the types `ProfileType`, `ButtonViewer`, `ButtonPage`, `ButtonRelationship`, `ButtonState` and `decideButton(viewer, page, relationship)` implementing the 12 row table of design section 2, first match wins, with an outgoing `declined` treated as `request_sent`; no imports from Supabase or Next
    - Add `src/features/relationships/button-state.test.ts` with an example case for every criterion of Requirement 2: signed out, needs setup, managed page, business on person page, follow, following, connect, request sent for `pending` and `declined`, respond, connected, incoming `declined` giving `connect`
    - Commits: `feat(relationships): add pure relationship button decision function`; `test(relationships): unit test every button state`
    - Close-out
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 2.17, 20.4_

  - [ ]* 6.2 Write the property test for precedence
    - **Property 1: Precedence and no offer**
    - **Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.13, 2.14, 2.15, 2.16, 2.17, 2.18**
    - In `button-state.test.ts`, `numRuns: 100`, tag `Feature: 02-connections-circles, Property 1`: signed out always gives `sign_in`; needs setup always gives `finish_setup`; a managed page id always gives `none`; business on a person page always gives `none` and never `connect`, `follow` or `respond`
    - Commit: `test(relationships): property test button precedence`

  - [ ]* 6.3 Write the property test for declined and pending
    - **Property 2: A declined request looks like a pending one to the sender**
    - **Validates: Requirements 2.9, 3.10, 4.5**
    - In `button-state.test.ts`, `numRuns: 100`: an outgoing `declined` and an outgoing `pending` connection give `request_sent` for every same type onboarded viewer. The grouping half of this property is added in task 9.2
    - Commit: `test(relationships): property test declined reads as pending in the button`

  - [ ]* 6.4 Write the property test for the decision table
    - **Property 3: The decision table is total and matches the model**
    - **Validates: Requirements 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12**
    - In `button-state.test.ts`, `numRuns: 100`: for any onboarded viewer on a page that rows 1 to 4 do not match, `decideButton` equals an independent reference table over acting type, page type, relationship type, direction and status
    - Commit: `test(relationships): property test decision table matches the model`

- [ ] 7. Public profile page
  - [x] 7.1 Add the profile queries
    - Add `src/features/profiles/queries.ts` with `getPublicProfile(handle)` (`from("profiles").select(PUBLIC_PROFILE_COLUMNS + ", business_details(category)").eq("handle", h).maybeSingle()` through the Server_Client) and `getRelationshipCounts(profileId)` (`rpc("relationship_counts", { p_profile_id })`)
    - Add `src/features/relationships/queries.ts` with `getMyRelationships(actingId)` (`rpc("my_relationships", { p_acting })`) and the `RelationshipRow` type
    - Regenerated types from tasks 2.2 and 3.2 must already cover the RPC names; no data access code is written from a guessed column name
    - Commit: `feat(profiles): add public profile and relationship count queries`
    - Close-out
    - _Requirements: 1.6, 1.7, 1.11, 3.1_

  - [x] 7.2 Build the profile page at `/[handle]`
    - Add `src/features/profiles/public-profile.tsx` (server component) showing, in order, `InitialsAvatar`, display name (always), handle, business category and location when present, bio when present, "what I do" tags when present, counts (connections for a person; followers and connections for a business), then the button slot. Empty fields and their headings are omitted
    - Add `src/app/(public)/[handle]/page.tsx`: `normaliseHandle` first (a `null` calls `notFound()` before any database call), `getPublicProfile` (no row calls `notFound()`, same call for missing, invalid and hidden), `getRelationshipCounts`, `getOnboardingInfo()` for the viewer state, and for an onboarded viewer `getActingContext()` plus `getMyRelationships`, then pick the row whose `other_profile_id` is the page id and call `decideButton`. Add `export const metadata = { robots: { index: false, follow: false } }` with a static title. Add no `loading.tsx` under `[handle]`, so `notFound()` returns 404 before streaming
    - Show an edit link to `/edit` on the viewer's own person page and to `/business/edit` on the business page they act as
    - Render the states `sign_in` (link to `/sign-in?next=/<handle>`) and `finish_setup` (link to `/onboarding?next=/<handle>`) and `none` as static output now; the interactive states are wired in task 8.2
    - In `src/proxy.ts`, add `Cache-Control: private, no-store` when a verified session exists and the path is a single segment matching the handle format; extend `src/proxy.test.ts` with that case and a signed out case that gets no such header
    - Confirm `sitemap.ts` lists no profile page
    - Add the keys `profile.*` and `relationship.button.signIn`, `.finishSetup` to both string files
    - Commits: `feat(profiles): add public profile page with noindex`; `feat(profiles): send no-store for signed in profile requests`; `test(profiles): unit test profile no-store header`
    - Close-out
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.13, 1.14, 1.15, 1.16, 2.18, 2.19, 2.20_

- [x] 8. Relationship actions
  - [x] 8.1 Add the relationship server actions
    - Add `src/features/relationships/actions.ts` (`"use server"`) with `sendRequest({ targetId, kind })`, `respond({ relationshipId, accept })` and `removeRelationship({ relationshipId })`, each: Zod parse (`uuidSchema`, `z.enum(["connection","follow"])`, `z.boolean()`), `getActingContext()` for the acting profile (never an id from the browser), `createClient()` as the user, then `request_relationship({ p_from, p_to, p_type })`, `respond_to_connection({ p_relationship_id, p_accept })` or `remove_relationship({ p_relationship_id })`; map errors with `mapDbError`, log with `logDbError`, and `revalidatePath("/", "layout")` on success. Return `{ ok: true } | { ok: false; message }` with a translated message
    - Add `src/features/relationships/actions.test.ts` with a mocked Supabase client: a non uuid id returns `error.generic` without calling the database; the acting id passed to the RPC is the context's profile id and ignores any extra field in the input; a `PT409 relationship.exists` error returns the `exists` message
    - Commits: `feat(relationships): add connect, respond and remove server actions`; `test(relationships): unit test relationship actions`
    - Close-out
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 3.11, 3.14, 17.1, 17.2_

  - [x] 8.2 Add the Relationship_Button and wire it into the profile page
    - Add `src/features/relationships/relationship-button.tsx` (client component) that receives the state, the page profile id and the relationship id and decides nothing itself: `connect` and `follow` buttons, `request_sent` text with Withdraw, `respond` with Accept and Decline, `connected` text with Remove behind `ConfirmDialog` (the text says the person also leaves every circle of both profiles and is not told), `following` text with Unfollow; use `useTransition` and show action errors with `role="alert"`
    - Mount it in `public-profile.tsx` for the interactive states
    - Add the remaining `relationship.button.*` keys (connect, follow, requestSent, withdraw, accept, decline, connected, remove, following, unfollow, confirmRemove) to both string files
    - Commit: `feat(relationships): add relationship button to the profile page`
    - Close-out
    - _Requirements: 2.18, 2.21, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_

- [x] 9. Requests screen
  - [x] 9.1 Add the grouping function with its tests
    - Add `src/features/relationships/group.ts` with `groupRelationships(rows, actingType)` returning `incoming`, `sent`, `connections`, `followers`, `following` as in design section 4; incoming `declined` connections are dropped; outgoing rows arrive as `pending` and land in `sent`
    - Add `src/features/relationships/group.test.ts`: one example per group, incoming `declined` dropped, followers only for a business acting profile and following only for a person
    - Commits: `feat(relationships): add relationship grouping function`; `test(relationships): unit test relationship grouping`
    - Close-out
    - _Requirements: 4.2, 4.3, 4.4, 4.5_

  - [ ]* 9.2 Write the property tests for grouping
    - **Property 4: Grouping partitions the rows**
    - **Property 2: A declined request looks like a pending one to the sender (grouping half)**
    - **Validates: Requirements 4.2, 4.3, 4.4, 4.5, 2.9, 3.10**
    - In `group.test.ts`, `numRuns: 100`: every row lands in exactly one group or is dropped; a row is dropped only when it is an incoming declined connection; followers is non empty only for incoming `follow` rows of a business; an outgoing `declined` and an outgoing `pending` connection land in the same group and no group exposes a declined outgoing status
    - Commit: `test(relationships): property test grouping partitions rows`

  - [x] 9.3 Build the Requests_Screen at `/connections`
    - Add `src/app/(app)/connections/page.tsx` (server): read once with `getMyRelationships(acting.profileId)`, call `groupRelationships`, render sections for incoming (Accept, Decline), sent (Withdraw), connections (Remove with `ConfirmDialog`), and followers (business, no action) or following (person, Unfollow); each row links to `/<other_handle>`; empty lists show a translated empty state with one next step; a static title
    - Add `src/features/relationships/request-lists.tsx` (client rows calling `respond` and `removeRelationship` through `useTransition`)
    - Add the `connections.*` keys (title, section headings, empty states) to both string files
    - Commit: `feat(relationships): add requests screen`
    - Close-out
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 17.5_

- [x] 10. Circles
  - [x] 10.1 Add the circle schemas and label helpers with tests
    - Add `src/features/circles/schema.ts`: `privateNameSchema` and `memberLabelSchema` (`z.string().trim().min(1).max(50)`), `saveLabelSchema` as a discriminated union on `show` so the label is required only when `show` is true
    - Add `src/features/circles/label.ts` with `prefillLabel(stored, fallbackName)`, `shownLabel(show, stored)` and `pickCandidates(rows, actingType, memberIds)` as in design section 5
    - Add `schema.test.ts` (blank, 50 and 51 characters, label required only with the switch on) and `label.test.ts` (prefill uses the stored label when non blank else the fallback; `shownLabel(false, x)` is null; candidates are accepted connections plus follows for a business, excluding members)
    - Commits: `feat(circles): add circle schemas and label helpers`; `test(circles): unit test circle schemas and label helpers`
    - Close-out
    - _Requirements: 6.5, 8.3, 8.4, 8.7, 8.9, 9.2, 11.5, 20.1, 20.5_

  - [ ]* 10.2 Write the property test for the member label
    - **Property 7: The member label is never shown while the switch is off**
    - **Validates: Requirements 8.2, 8.3, 8.4, 8.9, 11.5**
    - In `label.test.ts`, `numRuns: 100`: `shownLabel(false, x)` is always null; `shownLabel(true, x)` is `x` only when it has non blank text; `prefillLabel` returns the stored label when non blank, else the fallback, and is never empty for a non empty fallback
    - Commit: `test(circles): property test member label visibility`

  - [ ]* 10.3 Write the property test for the member picker
    - **Property 8: The member picker offers exactly the eligible profiles**
    - **Validates: Requirements 9.2**
    - In `label.test.ts`, `numRuns: 100`: `pickCandidates` returns exactly the accepted connections, plus follow rows when the acting profile is a business, and none already in the member set
    - Commit: `test(circles): property test member picker eligibility`

  - [x] 10.4 Add the circle queries and actions
    - Add `src/features/circles/queries.ts` with `listCircles(acting)` (select `id, private_name, show_member_label, member_label, is_all_followers, created_at`, `.eq("owner_profile_id", acting)`, ordered by `created_at` then `id`), `getCircle(id, acting)` (`maybeSingle`) and `getMembers(circleId)` (`circle_members` with `member:profiles!member_profile_id(handle, display_name)`; if the generated types disagree with the embed, use a second `profiles` select by id list)
    - Add `src/features/circles/actions.ts` with `createCircle`, `renameCircle`, `saveLabel`, `deleteCircle`, `addMember`, `removeMember`, each: Zod parse, acting profile from `getActingContext()`, user client, writes scoped with `.eq("owner_profile_id", acting)`; `renameCircle` updates only `private_name`; `saveLabel` with the switch off updates only `show_member_label: false` and keeps the stored label; updates and deletes use `.select("id")` and an empty result returns the translated not found message; errors go through `mapDbError` and `logDbError`; never write `is_all_followers`; never touch `notifications`; never delete `circle_members` on relationship removal
    - Add `src/features/circles/actions.test.ts` with a mocked client: `saveLabel` off sends only `show_member_label`; `renameCircle` sends only `private_name`; `23505` on `circle_members_circle_member_key` returns ok
    - Commits: `feat(circles): add circle queries and server actions`; `test(circles): unit test circle actions`
    - Close-out
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.6, 6.7, 8.5, 8.6, 8.8, 9.1, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 10.1, 10.2, 17.1_

  - [x] 10.5 Build the Circles_Screen at `/circles`
    - Add `src/app/(app)/circles/page.tsx` (server): the All_Followers_Circle first for a business (translated name, built in marker, follower count from `relationship_counts`), then the other circles in the order of `listCircles`, each linking to `/circles/<uuid>`; the create form; the translated line `circles.nothingToShare`; the empty state with a create action; a static title; render `private_name` only here and on the detail screen
    - Add `src/features/circles/circle-forms.tsx` (client): create form, field level error for `privateName`
    - Add the `circles.*` keys (title, create, nameLabel, allFollowers, builtIn, nothingToShare, empty, notFound) to both string files
    - Commit: `feat(circles): add circles list screen`
    - Close-out
    - _Requirements: 6.1, 6.2, 6.8, 6.9, 7.1, 7.2, 7.3, 7.4, 11.1, 17.5_

  - [x] 10.6 Build the Circle_Detail_Screen at `/circles/[id]`
    - Add `src/app/(app)/circles/[id]/page.tsx`: check `id` with `uuidSchema`, `getCircle`; an invalid id, a missing circle and another owner's circle all call `notFound()`; show rename, the Member_Label_Switch "Show a label to people in this circle" (off by default; the field is hidden while off and pre filled with `prefillLabel` when turned on), the member list, the candidate picker from `pickCandidates(getMyRelationships(...))`, Remove per member, delete behind `ConfirmDialog`, and the translated line that removing a connection also removes them from every circle
    - For the All_Followers_Circle show only the label switch and field (pre filled with the translated name in the Interface_Language), the line that every follower is in it automatically, and no member list, rename, delete, add or remove controls
    - Put no Private_Name or label in the URL, title, metadata or any log line
    - Add the remaining `circles.*` keys (labelSwitch, labelField, membersHeading, addMember, noCandidates, removalNote, allFollowersAuto, confirmDelete) to both string files
    - Commit: `feat(circles): add circle detail screen with label switch and members`
    - Close-out
    - _Requirements: 6.3, 6.4, 6.7, 7.1, 7.2, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.1, 9.2, 9.3, 9.4, 9.9, 9.10, 11.2, 11.3, 11.4, 11.5, 17.5_

- [ ] 11. Business pages
  - [x] 11.1 Add the Business_Fields schema with tests
    - Add `src/features/business/schema.ts` with `businessSchema` as in design section 11 (`handleSchema`, `displayNameSchema`, category, city at most 80, bio at most 1000, `dotColour` from `DOT_COLOURS`, empty optional values stored as null)
    - Add `src/features/business/schema.test.ts`: uppercase handle rejected, 80 and 81 character category and city, 1000 and 1001 character bio, empty optional values become null
    - Commits: `feat(business): add business fields schema`; `test(business): unit test business schema boundaries`
    - Close-out
    - _Requirements: 12.2, 20.1_

  - [x] 11.2 Build the Business_Create_Screen and `createBusiness`
    - Add `src/features/business/actions.ts` `createBusiness`: Zod parse, `getActingContext()`, `rpc("create_business", { p_acting: acting.profileId, p_handle, p_display_name, p_category, p_city, p_bio, p_dot_colour })` through the user client; on success `switchActingProfile(id)` then `redirect("/" + handle)`; errors through `mapDbError` (field errors on `handle`, `displayName`, `bio`, `city`, `category`; messages for `must_act_as_person`, `limit_reached` and `acting.not_allowed`; generic otherwise). The action inserts into no table itself
    - Add `src/features/business/business-form.tsx` (client, shared by create and edit) with native controls and translated labels
    - Add `src/app/(app)/business/new/page.tsx`: while the acting profile is a business show the translated message and a button calling `switchActingProfile` with the login's own person profile (`ctx.managed.find(m => m.role === "person")`) instead of the form
    - Add `src/features/business/actions.test.ts` with a mocked client: the RPC receives the acting id from the context and ignores any browser value; `business.limit_reached` returns the `limitReached` message
    - Add the `business.*` keys (titles, labels, `mustActAsPerson` explanation, `switchToPerson`) to both string files
    - Commits: `feat(business): add create business action and screen`; `test(business): unit test create business action`
    - Close-out
    - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 12.12, 12.13, 12.14, 12.15, 12.16, 12.17, 13.12, 17.1_

  - [-] 11.3 Build the Business_Edit_Screen and `updateBusiness`
    - Add `updateBusiness` to `src/features/business/actions.ts`: parse `businessSchema` plus a hidden `confirmHandleChange`; compare the submitted handle with `ctx.acting.handle` from `my_profiles()` (not a form value); a different handle without `"yes"` returns `{ needsConfirm: true }` and saves nothing; `update({ handle, display_name, bio, city, dot_colour }).eq("id", acting).select("id")` (zero rows returns `error.generic`), then `business_details` `upsert({ profile_id, category }, { onConflict: "profile_id" })`
    - Add `src/app/(app)/business/edit/page.tsx`: redirect to `/home` unless the acting profile is a business; pre fill from the public profile and `business_details`; the form opens `ConfirmDialog` (Handle_Change_Dialog) when the handle differs from its initial value, confirm sets the flag and submits, cancel saves nothing and keeps the form; no opening hours, phone, website, address, photo, manager or delete controls
    - Extend `actions.test.ts`: a changed handle without confirmation saves nothing; zero updated rows returns `error.generic`
    - Add `business.handleChange.*` keys (title, body, confirm, cancel) to both string files
    - Commits: `feat(business): add edit business action and screen`; `test(business): unit test handle change confirmation`
    - Close-out
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 17.1_

- [ ] 12. Person edit
  - [~] 12.1 Add `parseTags` and the person schema with tests
    - Add `src/features/profiles/schema.ts` with `parseTags(raw)` (split on commas, trim, lowercase, drop empties and duplicates, keep first seen order) and `personSchema` (`displayNameSchema`, bio trimmed at most 1000 with empty stored as null, tags piped into at most 20 tags of 1 to 40 characters; over the limit is rejected, not cut)
    - Add `src/features/profiles/schema.test.ts`: blank display name, 80 and 81 characters, bio 1000 and 1001, mixed case and spaced tags, empty tags between commas, duplicates, 20 and 21 tags, 40 and 41 character tags
    - Commits: `feat(profiles): add person edit schema and tag parser`; `test(profiles): unit test person schema and tag rule`
    - Close-out
    - _Requirements: 15.4, 15.5, 20.2_

  - [ ]* 12.2 Write the property test for tag parsing
    - **Property 6: Tag parsing satisfies the tag rule and is stable**
    - **Validates: Requirements 15.4, 15.5, 20.2**
    - In `src/features/profiles/schema.test.ts`, `numRuns: 100`: an accepted result has at most 20 tags, each 1 to 40 characters, lowercase, trimmed and distinct; joining with commas and parsing again returns the same list
    - Commit: `test(profiles): property test tag parsing`

  - [~] 12.3 Build the Person_Edit_Screen and `updatePerson`
    - Add `src/features/profiles/actions.ts` `updatePerson`: Zod parse, acting profile from `getActingContext()`, `update({ display_name, bio, what_i_do }).eq("id", acting).select("id")` and nothing else; zero rows returns `error.generic`; `23514` on `profiles_what_i_do_valid` shows `edit.error.tags` on the tag field; length errors show on their fields; ignore any profile id from the browser
    - Add `src/features/profiles/person-edit-form.tsx` (client) and `src/app/(app)/edit/page.tsx` (redirects an acting business to `/business/edit`; one comma separated tag field; on success shows the saved values and a link to `/<handle>`); no handle, photo, city, country, dot colour, theme or delete controls
    - Add `src/features/profiles/actions.test.ts` with a mocked client: only the three columns are sent; zero rows returns `error.generic`
    - Add the `edit.*` keys (title, tags label and help, saved, viewPage) to both string files
    - Commits: `feat(profiles): add person edit action and screen`; `test(profiles): unit test person edit action`
    - Close-out
    - _Requirements: 15.1, 15.2, 15.3, 15.6, 15.7, 15.8, 15.9, 15.10, 15.11, 15.12, 15.13, 15.14, 17.1_

- [ ] 13. Navigation, routes and robots
  - [~] 13.1 Update the shell navigation and the home page
    - Edit `src/app/(app)/layout.tsx`: `NAV` becomes a list of `{ key, href? }`; Connections (`/connections`, new key `nav.connections`), Circles (`/circles`) and Edit (`/edit`) render as links with `aria-current="page"` when the `x-pathname` equals the href or starts with `href + "/"` (Edit is current for `/edit` and `/business/edit`); Notifications and Search stay non link placeholders marked "coming later"
    - Edit `src/app/(app)/home/page.tsx`: add a link to `/business/new`
    - Add `nav.connections` and the home link text to both string files
    - Commit: `feat(kiro): link connections, circles and edit in the app shell`
    - Close-out
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.10_

  - [~] 13.2 Update the route lists
    - Edit `APP_ROUTES` in `src/proxy.ts` to add `/connections`, `/circles`, `/business` and `/edit`; the prefix match must redirect `/circles/<uuid>` with the exact path in `next`; extend `src/proxy.test.ts` for each prefix, a sub path and the `private, no-store` header
    - Edit `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts` with the four prefixes and add four cases to `src/lib/pwa/network-only.test.ts`
    - Edit `src/app/robots.ts` to disallow the four prefixes (profile pages stay allowed so crawlers can read their `noindex`)
    - Re-run `src/lib/supabase/reserved-handles.test.ts` and confirm every new top level folder (`connections`, `business`, `circles`, `edit`) is reserved
    - Commits: `feat(kiro): gate and cache-bypass the new app routes`; `test(kiro): unit test route prefixes for spec 02`
    - Close-out
    - _Requirements: 5.6, 5.7, 5.8, 5.9, 17.5, 17.6, 18.5, 18.6_

- [ ] 14. Translations
  - [~] 14.1 Check parity and list the new Swahili strings
    - Run the existing key parity unit test and confirm `en.ts` and `sw.ts` have identical key sets; search `src/features` and `src/app` for any user visible literal added by this spec that does not go through `t()` and move it into both files
    - Check the Swahili text is natural for Kenyan readers (for example `business.error.limitReached` as a natural equivalent of "You can manage up to 10 business pages.")
    - Write the list of every new Swahili string (key, English text, Swahili text) to a scratch section of `DEVLOG.md` for the pull request, so Dominic can review it. The second native speaker check in `docs/LEGAL.md` stays open and is noted in the list
    - Commit: `feat(i18n): complete spec 02 english and swahili strings` (only if files changed)
    - Close-out
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_

- [ ] 15. Tests
  - [~] 15.1 Add the circle silence pgTAP test
    - Add `supabase/tests/20_circle_silence.test.sql` (`begin; select plan(n); ... rollback;`): as an owner with accepted connections, create, rename, label on, label off, add a member, remove a member and delete a circle, and after each action assert the `notifications` row count of every profile (owner and member) is unchanged
    - Run `supabase test db --linked supabase/tests/20_circle_silence.test.sql`; this test is required
    - Commit: `test(circles): add pgtap test that circle actions write no notifications`
    - Close-out
    - _Requirements: 10.1, 10.2, 10.5, 20.6_

  - [~] 15.2 Add the source tree silence unit test
    - Add `src/features/circles/silence.test.ts`: reads the source tree and fails if any file under `src/app/(public)`, `src/features/profiles` or `src/features/relationships` imports from `features/circles`; asserts the only circle href helper accepts a uuid; asserts no `console.*` call in `src/features/circles` prints `error.message`
    - Commit: `test(circles): unit test that public code never imports circle code`
    - Close-out
    - _Requirements: 7.2, 7.3, 10.3, 17.2_

  - [~] 15.3 Add the Playwright smoke test
    - Add `tests/e2e/profile-and-gates.spec.ts` (360 px and 1440 px): `/amina` and `/kahawacorner` render their page; `/missinghandle`, `/ab` and a reserved word with no route (for example `/admin`) give the same Not_Found_Page and status 404; a signed out visit to a profile shows "Sign in to connect" with a link carrying `next=/<handle>`; `/connections`, `/circles`, `/circles/<uuid>`, `/business/new`, `/business/edit` and `/edit` redirect a signed out visitor to `/sign-in?next=<path>`
    - Do not add a signed in connect and accept test: seeded logins use email sign in links and no login can be made without the secret key outside `supabase/seed/`. Record this reason in the DEVLOG entry for this task
    - Run `npm run test:e2e`
    - Commit: `test(relationships): add e2e smoke tests for profile pages and route gates`
    - Close-out (include `npm run test:e2e`)
    - _Requirements: 20.12, 20.13, 20.14, 20.15, 20.16, 20.17_

  - [~] 15.4 Checkpoint: all checks pass
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, and the touched pgTAP files in groups (`01`, `02`, `04`, `17`, `18`, `19`, `20`; a full run can trip the pooler circuit breaker for files 10 to 16). Confirm the advisors show the New_Advisor_Baseline and nothing new
    - Fix any failure at its cause; never weaken or delete a test. Ask Dominic if questions arise
    - _Requirements: 20.18_

- [ ] 16. Property_Suite files, run once
  - [~] 16.1 Run the first group: relationships and circle access
    - Never run `npm run test:property` or the whole suite. Run `npx vitest run tests/property/relationships.property.test.ts tests/property/circle-access.property.test.ts` as a long command with a long timeout (or as a background process and read its output); do not run it as a routine check
    - If a file times out, run it alone again and record the clean result; if a file fails, fix the cause and run it again, never weaken the test. Record each result for the pull request
    - No commit unless a fix was needed
    - _Requirements: 20.7, 20.8, 20.9, 20.10_

  - [~] 16.2 Run the second group: circle privacy and visibility
    - Run `npx vitest run tests/property/circle-privacy.property.test.ts tests/property/visibility.property.test.ts` with the same rules as task 16.1 and record the results
    - _Requirements: 20.8, 20.9, 20.10_

  - [~] 16.3 Run the third group: search, story label and status replacement
    - Run `npx vitest run tests/property/search.property.test.ts tests/property/story-label.property.test.ts tests/property/status-replacement.regression.test.ts` with the same rules and record the results; all seven files must have a clean result before the pull request
    - _Requirements: 20.8, 20.9, 20.10_

- [ ] 17. Documents
  - [~] 17.1 Update the project documents
    - `docs/ARCHITECTURE.md`: the new routes (`/[handle]`, `/connections`, `/circles`, `/circles/[id]`, `/business/new`, `/business/edit`, `/edit`) and the feature folders `features/relationships`, `circles`, `business`, `profiles`
    - `docs/SECURITY.md`: the new routes' caching, `create_business` as the only business creation path, the closed insert path; confirm the 28 `authenticated` warning count and the 34 total from task 3.2
    - `docs/DATABASE.md`: the reserved handles migration, `create_business`, the changed `profiles_authenticated_insert` policy
    - `AGENTS.md`: confirm the "When a task is done" baseline reads 28 `authenticated` warnings (changed in task 3.2); change nothing else unless a command changed
    - `PROGRESS.md` and `DEVLOG.md`: final entry for the spec, including the skipped signed in E2E test and the Property_Suite results
    - Commit: `docs(kiro): update architecture, security, database and progress for spec 02`
    - _Requirements: 18.13, 18.14, 21.1_

  - [~] 17.2 Write the decision records
    - Write `docs/decisions/009-relationship-button.md` (context, decision, consequences) with the `decideButton` table, the declined to pending rule and that TypeScript never decides who may connect, as in design section 15
    - Write `docs/decisions/010-create-business-definer-and-closed-insert-path.md` with why an insert policy cannot see the acting profile, the definer function and its checks, the Business_Limit of 10 and its parallel call limit, the closed insert path and the consequence for future import or admin tools
    - Commit: `docs(kiro): record relationship button and create_business decisions`
    - _Requirements: 2.22, 21.2_

  - [~] 17.3 Record the follower removal gap
    - Add an entry to `docs/future-features.md`: a business owner cannot remove or block a follower, because only the follower can end a Follow (Spec 00 Req 8.14); no remove follower or block action is built in this spec
    - Commit: `docs(kiro): record follower removal gap in future features`
    - _Requirements: 22.1, 22.2_

- [ ] 18. Reviews
  - [~] 18.1 Run the privacy-reviewer
    - Invoke `privacy-reviewer` on the spec's migrations, policies, functions and server code. Ask it to verify explicitly: `20_circle_silence` passes and no migration touches circle tables, triggers or policies; a non owner cannot read a circle name through any new query, function or page; `create_business` and the policy change reveal nothing to a non owner; the profile page reads only `PUBLIC_PROFILE_COLUMNS`, `business_details.category` and `relationship_counts`; no `console.*` prints `error.message` for circle actions
    - Fix every Critical and High finding in new commits (atomic, Conventional); save the report under `docs/reviews/` for the pull request
    - _Requirements: 10.4, 21.3_

  - [~] 18.2 Run the security-reviewer
    - Invoke `security-reviewer` on the app code (server actions, route handlers, proxy changes). Fix every Critical and High finding in new commits and save the report under `docs/reviews/`
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 21.3_

  - [~] 18.3 Run the design-reviewer with screenshots
    - Start the app (ask Dominic to run `npm run dev` himself if it is not running) and invoke `design-reviewer` on the profile page in every Button_State, the Requests_Screen, the Circles_Screen, the Circle_Detail_Screen, the Business_Create_Screen and the Person_Edit_Screen, in light and dark mode, at 360 px and 1440 px
    - Fix every Critical and High finding in new commits; save the report and screenshots under `docs/reviews/02-design/`
    - _Requirements: 21.3, 21.4_

  - [~] 18.4 Re-run the checks after review fixes
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and any pgTAP file or Property_Suite file whose area a fix touched; the advisors still show the New_Advisor_Baseline
    - _Requirements: 20.18_

- [ ] 19. Pull request
  - [~] 19.1 Open the pull request
    - Push `spec/02-connections-circles`; open a pull request into `main` titled `Spec 02: Connections and circles` with the `git.md` headings: Summary, Spec (link to `.kiro/specs/02-connections-circles/`), Tasks completed (checklist), Database changes (the three migrations, the policy and function changes, advisor results at 6 `anon` and 28 `authenticated`), Tests (every suite and result, including the seven Property_Suite files and the skipped signed in E2E with its reason), Reviews (privacy, security and design reports with screenshots), Notes (decisions 009 and 010, the two writes in the business edit, the Business_Limit race, the PostgREST embed check, every new Swahili string with key and English text for Dominic's review, the open second native speaker check)
    - Use the `gh` CLI or the GitHub MCP tools; never push to `main`
    - _Requirements: 16.4, 21.5_

  - [~] 19.2 **Needs Dominic:** review and merge, then stop
    - Stop here. Tell Dominic the pull request is ready and ask him to review and merge it with a merge commit (not squash). Do not merge, do not start another spec, and do not touch `main`
    - After he merges: delete the branch and update local `main`, then update `PROGRESS.md` on the next spec's branch
    - _Requirements: 21.5, 21.6, 21.7_

## Notes

- **Close-out for every task:**
  1. Run `npm run typecheck`, `npm test` and `npm run lint`; run `npm run build` when the task adds a route or changes `next.config.ts`; run `npm run test:e2e` when the task touches routes or the proxy. Every check must pass.
  2. Database tasks also run the pgTAP files they touched and check the advisors (Advisor_Baseline of 6 `anon` and 27 `authenticated` warnings before task 3.2; New_Advisor_Baseline of 28 `authenticated` from task 3.2 on; leaked password protection; nothing new).
  3. Add the DEVLOG.md entry (the build diary hook may add it; check it) and update PROGRESS.md with the current task, what changed, blockers and the next step. Commit both as `docs(kiro): log spec 02 task <n>`.
  4. Make the task's named commits, staging each path explicitly and checking `git status` and `git diff --staged` first. One logical change per commit; every commit leaves the project building and its tests passing. A migration and its pgTAP test may share a commit.
  5. Push `spec/02-connections-circles` after every completed task.
  Never commit to `main`, never force push or amend pushed commits, never commit `.env` files.
- **Migration_Workflow** (supabase.md):
  1. `supabase migration new <name>`.
  2. Apply to `pavio` (ref `tmglpalznmyonaynojyy`) with MCP `apply_migration`, never to any other project (never `pavio-prod`); stop and ask Dominic if any target differs.
  3. `supabase migration fetch --yes`.
  4. MCP `get_advisors` for security and performance.
  5. `supabase gen types typescript --linked > src/lib/supabase/types.ts`.
  Never edit an applied migration. No `drop`, `truncate`, unscoped `delete` or `db reset`. Each migration is described to Dominic and applied only after his approval of that migration alone. Order: reserved handles, then `create_business`, then the insert policy.
- **Property suite:** run only the seven files of tasks 16.1 to 16.3, once, in groups. Never run `npm run test:property` and never run the suite after each task.
- **Commit scopes:** use the git.md scopes where they fit (`profiles`, `relationships`, `circles`, `i18n`, `pwa`, `kiro`). For business pages use `business`, as the design names the feature folder. Never combine unrelated changes in one commit.
- **Optional tasks:** tasks marked `*` are the fast-check property tests of pure functions (Properties 1 to 9 of the design). They can be skipped for a faster MVP. The example unit tests, the pgTAP tests (Properties 10 to 12 are covered by `18`, `19` and `20`) and the silence tests are required.
- **Point to confirm when the task starts:** task 10.4, whether the PostgREST embed `profiles!member_profile_id(...)` type checks against the regenerated types; if not, use the second select fallback.
- Tasks run in order, one at a time, because they share one hosted database, one branch, DEVLOG.md and PROGRESS.md.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["3.1"] },
    { "id": 5, "tasks": ["3.2"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["5.1"] },
    { "id": 9, "tasks": ["5.2"] },
    { "id": 10, "tasks": ["5.3"] },
    { "id": 11, "tasks": ["5.4"] },
    { "id": 12, "tasks": ["5.5"] },
    { "id": 13, "tasks": ["6.1"] },
    { "id": 14, "tasks": ["6.2"] },
    { "id": 15, "tasks": ["6.3"] },
    { "id": 16, "tasks": ["6.4"] },
    { "id": 17, "tasks": ["7.1"] },
    { "id": 18, "tasks": ["7.2"] },
    { "id": 19, "tasks": ["8.1"] },
    { "id": 20, "tasks": ["8.2"] },
    { "id": 21, "tasks": ["9.1"] },
    { "id": 22, "tasks": ["9.2"] },
    { "id": 23, "tasks": ["9.3"] },
    { "id": 24, "tasks": ["10.1"] },
    { "id": 25, "tasks": ["10.2"] },
    { "id": 26, "tasks": ["10.3"] },
    { "id": 27, "tasks": ["10.4"] },
    { "id": 28, "tasks": ["10.5"] },
    { "id": 29, "tasks": ["10.6"] },
    { "id": 30, "tasks": ["11.1"] },
    { "id": 31, "tasks": ["11.2"] },
    { "id": 32, "tasks": ["11.3"] },
    { "id": 33, "tasks": ["12.1"] },
    { "id": 34, "tasks": ["12.2"] },
    { "id": 35, "tasks": ["12.3"] },
    { "id": 36, "tasks": ["13.1"] },
    { "id": 37, "tasks": ["13.2"] },
    { "id": 38, "tasks": ["14.1"] },
    { "id": 39, "tasks": ["15.1"] },
    { "id": 40, "tasks": ["15.2"] },
    { "id": 41, "tasks": ["15.3"] },
    { "id": 42, "tasks": ["15.4"] },
    { "id": 43, "tasks": ["16.1"] },
    { "id": 44, "tasks": ["16.2"] },
    { "id": 45, "tasks": ["16.3"] },
    { "id": 46, "tasks": ["17.1"] },
    { "id": 47, "tasks": ["17.2"] },
    { "id": 48, "tasks": ["17.3"] },
    { "id": 49, "tasks": ["18.1"] },
    { "id": 50, "tasks": ["18.2"] },
    { "id": 51, "tasks": ["18.3"] },
    { "id": 52, "tasks": ["18.4"] },
    { "id": 53, "tasks": ["19.1"] },
    { "id": 54, "tasks": ["19.2"] }
  ]
}
```
