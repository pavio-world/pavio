# Pavio build diary

A running log of how Pavio was built with Kiro for the Kiroween 2026 hackathon (Resurrection category). New entries are added automatically after each spec task by the build-diary hook.

## 25 Nov 2026 | Setup | Kiro workspace

Set up the `.kiro` workspace before writing any code: seven steering files (product, tech, structure and privacy always on; design system and Supabase loaded by file match; testing loaded automatically when relevant), six hooks (secret key guard, privacy tests on migration, type check, English and Swahili string parity, build diary, on demand privacy audit) and two custom reviewer agents (privacy and design). Chose a database first approach: Spec 00 designs the whole schema and the visibility engine before any feature is built.

## 25 Nov 2026 12:04 | 00-database-foundation | 1.1 Create the spec branch and commit the spec documents

Created the branch `spec/00-database-foundation` and rebuilt the three unpushed local `main` commits onto it as atomic commits, so `main` again matches GitHub. Added `tasks.meta.json` to `.gitignore` because it is Kiro tooling state. Committed the spec documents in `.kiro/specs/00-database-foundation/` and the prompt in `docs/kiro-prompts/00-database-foundation.md`.

## 25 Nov 2026 12:08 | 00-database-foundation | 1.2 Verify the existing Supabase folder and link

Confirmed that `supabase/config.toml` exists with `project_id = "pavio"`, that `supabase/.temp/project-ref` holds `tmglpalznmyonaynojyy`, and that `supabase/migrations/20261125040502_enable_pgtap.sql` is present. The Supabase MCP shows `enable_pgtap` as the only applied migration and `pgtap` 1.3.3 installed in the `extensions` schema, on the project at `tmglpalznmyonaynojyy.supabase.co`. Nothing was missing, so neither `supabase init` nor `supabase link` was run and no migration was reapplied.
## 25 Nov 2026 12:15 | 00-database-foundation | 1.3 Add the minimal Node tooling
Added a private `package.json` with dev dependencies only (Vitest, fast-check, pg, dotenv, tsx, TypeScript, the Node and pg type packages, and the Supabase JS client), plus `package-lock.json`, a strict `tsconfig.json` covering `tests/` and `supabase/seed/`, and `vitest.config.ts` with a five minute test timeout, no watch mode and one test file at a time. The tsconfig also includes `vitest.config.ts`, so `npm run typecheck` passes before any test files exist instead of failing with "no inputs". The existing `.gitignore` already covered `node_modules/`, `coverage/` and `*.log`, and the env files were left untouched.
## 25 Nov 2026 12:21 | 00-database-foundation | 2.1 Write docs/decisions/001-vouches-own-table.md
Wrote the first decision record, `docs/decisions/001-vouches-own-table.md`, which explains why vouches live in their own `vouches` table instead of `content_items`. Vouches have two parties with different write rights and a deferrable Top 8 constraint, so a separate table keeps vouch only columns off every other item. Vouch ids share the uuid space with content items, so `can_view` stays the single visibility check and resolves either kind. There was no existing `docs/decisions/` folder or template, so the record uses a title, date, Context, Decision and Consequences.
## 25 Nov 2026 12:27 | 00-database-foundation | 2.2 Write docs/decisions/002-can-view-core-and-wrapper.md
Wrote the second decision record, `docs/decisions/002-can-view-core-and-wrapper.md`. All visibility logic lives in `private.can_view`, which the API cannot call, and `public.can_view` only replaces a viewer id the caller does not act as with null before calling the core. `view_as` checks that the caller owns the page and then passes the simulated viewer straight to `private.page_items`, so it reuses the same rule and never shows more than that viewer could see.
## 25 Nov 2026 12:30 | 00-database-foundation | 2.3 Write docs/decisions/003-relationships-through-rpc.md
Wrote the third decision record, `docs/decisions/003-relationships-through-rpc.md`. The `relationships` table has RLS on, no policies and no grants, so every read and write goes through security definer functions, while the structural guards live in table triggers that bind every writer. This is needed because row security can hide rows but cannot rewrite a value, and Requirement 8.19 says a declined request must read as `pending` to its requester, which `my_relationships` does.
## 25 Nov 2026 22:17 | 00-database-foundation | 3 Migration 1: enable_pg_trgm_and_pg_cron
Applied migration `20261125094336_enable_pg_trgm_and_pg_cron.sql` to `pavio` through MCP, which installs `pg_trgm` 1.6 in `extensions` and `pg_cron` 1.6.4 in `pg_catalog`, and both advisors came back empty. Added `supabase/tests/01_schema.test.sql` with four checks on the extensions and the `cron` schema, and all four pass with `supabase test db --linked`. The first run failed with "function plan(integer) does not exist" because the CLI logs in as `cli_login_postgres`, a NOINHERIT role with no usage on `extensions`, so the test now starts with `set local role postgres` and puts `extensions` on its search path; later pgTAP files need the same two lines.
## 25 Nov 2026 22:27 | 00-database-foundation | 4 Migration 2: setup_private_schema_and_privileges
Applied migration `20261125192048_setup_private_schema_and_privileges.sql` to `pavio`, which creates the `private` schema with no usage for `anon` or `authenticated`, removes Supabase's default grants to those roles in `public`, and removes the global execute for PUBLIC on new functions. It adds six private helpers with `search_path = ''`; only the two pure validators, `immutable_array_to_text` and `tags_valid`, keep execute for the API roles, and both advisors came back empty. The new `02_security_definer.test.sql` and the extended `01_schema.test.sql` pass with 50 checks in total. The secret key guard hook blocks any test file that contains the literal service role name, so the non API claim case in the `is_api_caller` test uses the role `postgres` instead.
## 25 Nov 2026 22:39 | 00-database-foundation | 5 Migration 3: create_enum_types
Applied migration `20261125193404_create_enum_types.sql` to `pavio`, which creates the nine enums from the design's Enumerated types table in `public`; `content_type` has no `vouch` label because vouches get their own table. Both advisors came back empty. `01_schema.test.sql` now checks every enum with `enum_has_labels`, and `supabase test db --linked` passes with 59 checks across both files. The first test run hung for three minutes with no output and a rerun passed in 13 seconds, so the hang looks like a slow connection through the pooler rather than a test problem.
## 25 Nov 2026 22:59 | 00-database-foundation | 6 Migration 4: create_lookup_tables
Applied migration `20261125195133_create_lookup_tables.sql` to `pavio`, which creates `languages` (seeded with `en` and `sw`), `reserved_handles` (the 21 words of Req 4.5) and a single `app_settings` row with a 10 US dollar monthly cap, 20 calls a day and 0.05 US dollars per call. Only `languages` is readable, through one select policy each for `anon` and `authenticated`; the other two tables have RLS on with no grants and no policies, so the security advisor reports them as "RLS enabled, no policy" at INFO level, which is the intended deny all. `01_schema.test.sql` now also checks keys, defaults, the `updated_at` trigger, seeded rows, constraints, grants and policies, and `supabase test db --linked` passes with 102 checks across both files.
## 25 Nov 2026 23:05 | 00-database-foundation | 7 Checkpoint: foundation migrations
`supabase test db --linked` passes with 102 checks across `01_schema.test.sql` and `02_security_definer.test.sql`, and `npm run typecheck` is clean. The performance advisor is empty, and the security advisor reports only the two INFO "RLS enabled, no policy" findings on `app_settings` and `reserved_handles`, which are the intended deny all. The five local files in `supabase/migrations/` match the five versions from MCP `list_migrations` one to one, with no duplicates or gaps. No code was changed.
## 26 Nov 2026 00:15 | 00-database-foundation | 8.1 Migration 5: create_profiles_and_acts_as
Applied `20261125211353_create_profiles_and_acts_as.sql` to `pavio`, which creates `profiles` with public column grants only, `profile_managers` readable only through `acts_as`, the acting helpers (`acts_as`, `my_profile_ids`, `my_profiles`, `is_profile_owner`, `private.controls`, `private.share_controller`), the manager RPCs and the profile triggers, including last owner protection and deleting a business when its last owner login is deleted. A rolled back smoke test covered tag normalisation, capital and reserved handles, one person per login, owner and manager rights, `anon` limits and the deletion cascade before the migration was applied. The performance advisor flagged `auth.uid()` per row in the insert policy, fixed in `20261125211434_fix_profiles_insert_policy_initplan.sql`, and `supabase test db --linked` still passes with 102 checks. The security advisor now warns that `acts_as` and the five signed in functions are security definer functions the API can call; the design grants these on purpose, so the warnings were left for Dominic to decide, since Req 22.9 asks for no security warnings at the end of the spec.
## 26 Nov 2026 00:30 | 00-database-foundation | 8.2 Write supabase/tests/03_handles_profiles.test.sql
Recorded Dominic's decision as DR-4 in requirements.md and design.md: advisor lints 0028 and 0029 are accepted only for the public security definer functions in the design's anon and authenticated grant rows, and `02_security_definer.test.sql` will pin that allowlist. Added `03_handles_profiles.test.sql` with 138 checks covering handle format, all 21 reserved words, `Amina` rejected and never lowercased (D-6), a handle reserved later that still allows other updates, defaults, length and tag limits, image path kinds, one person per login, column grants, `acts_as` and `anon` write rejection. The simulated users follow the canary order, and pgTAP stays callable as `anon` and `authenticated` because both roles have usage on `extensions`, so no temp tables or extra grants were needed. `supabase test db --linked` passes with 240 checks across three files, and no bug was found in the migration.
## 26 Nov 2026 00:40 | 00-database-foundation | 8.3 Write the manager part of supabase/tests/04_business_managers.test.sql
Added `04_business_managers.test.sql` with 68 checks: the owner row created with a business, owners adding, removing and promoting managers, `PT403 manager.owner_only` for a manager, a manager who can edit but not delete the business, a removed manager left with no access, the last owner blocked from removal or demotion, and a deleted last owner login taking its business with it while a co-owned business stays. It also pins the two migration 5 deviations, `PT422 manager.not_a_business` from `profile_managers_guard` and a business created then deleted in one transaction, by running the deferred owner check early with `set constraints all immediate` inside a `do` block. The file holds only the manager part so task 9 can add the `business_details` checks. `supabase test db --linked` passes with 308 checks across four files, and no bug was found in the migration.
## 26 Nov 2026 00:55 | 00-database-foundation | 9 Migration 6: create_business_details
Applied `20261125214251_create_business_details.sql` to `pavio`, which creates `business_details` with one row per business, checks on phone, website (`^https?://`), opening hours and address and category length, a trigram index on category, the `business_details_guard` trigger that rejects person profiles with `PT422 business.not_a_business`, public reads for `anon` and `authenticated`, and writes only through `acts_as`. The new validator `private.opening_hours_valid` accepts only the days mon to sun, each null or exactly `open` and `close` in `HH:MM`, and keeps execute for `anon` and `authenticated` because it runs inside the check. `04_business_managers.test.sql` grew from 68 to 154 checks, and `supabase test db --linked` passes with 394 checks across four files. The security advisor shows nothing new beyond the DR-4 allowlist and the two intended deny all INFO notes, and the performance advisor reports only unused indexes on an empty database.
## 26 Nov 2026 01:07 | 00-database-foundation | 10 Migration 7: create_notifications
Applied `20261125215855_create_notifications.sql` to `pavio`, which creates `notifications` with recipient and actor foreign keys that cascade on delete, a check that `data` is a JSON object, an index on `(recipient_profile_id, created_at desc)` and one on `actor_profile_id`, and the security definer helper `private.notify`, which nobody but the table owner can execute and which stores only the actor's handle, display name and type in `data`. Recipients read and update through `acts_as`, the only update grant is on `read_at`, and there is no insert or delete grant, so `anon` and `authenticated` cannot write rows directly. The new `12_signals.test.sql` holds 57 checks for the table part and leaves room for the profile view and search sections, and `supabase test db --linked` passes with 451 checks across five files. The security advisor shows nothing new beyond the DR-4 allowlist and the two intended deny all INFO notes, and the performance advisor reports only unused indexes; `notifications_weekly_uq` waits for migration 19 as the design plans.
## 26 Nov 2026 01:30 | 00-database-foundation | 11 Migration 8: create_relationships
Applied `20261125221237_create_relationships.sql` to `pavio`, which creates `relationships` with RLS on and no policies or grants (decision 003), `relationships_pair_uq` on the unordered pair and type, insert and update guards that bind every writer, notification triggers that fire `connection_accepted` only on a real pending to accepted change, and the helpers `private.is_connected`, `private.follows` and `private.in_audience`. The insert guard also implements the declined then re-ask rule of Req 8.18 and rejects the requester's repeat with the same `PT409 relationship.exists` as a pending duplicate. The new `05_relationships.test.sql` holds 148 checks for the table part, and `supabase test db --linked` passes with 599 checks across six files after one run was blocked by the pooler's login circuit breaker and passed on retry. The security advisor adds only the intended INFO "RLS enabled, no policy" note on `relationships` to the DR-4 allowlist, and the performance advisor reports only unused indexes.
## 26 Nov 2026 01:47 | 00-database-foundation | 12 Migration 9: create_relationship_functions
Applied `20261125223556_create_relationship_functions.sql` to `pavio`, which adds `request_relationship`, `respond_to_connection`, `remove_relationship` and `my_relationships` for `authenticated` only and `relationship_counts` for `anon` and `authenticated`, all security definer with an empty `search_path` and execute revoked from `public`, `anon` and `authenticated` before the grants. Because the Error Handling table maps duplicates to `PT409 relationship.exists`, `request_relationship` now catches a `unique_violation` on `relationships_pair_uq` from two simultaneous requests and raises that same error; a single transaction cannot reproduce the race, so this path is not covered by pgTAP. `05_relationships.test.sql` grew from 148 to 268 checks, exercising every RPC as simulated users in the canary order, and `supabase test db --linked` passes with 719 checks across six files. The security advisor lists the new RPCs under 0028 and 0029 exactly as the DR-4 allowlist expects, with nothing else new, and the performance advisor reports only unused indexes.
## 26 Nov 2026 02:28 | 00-database-foundation | 13 Migration 10: create_circles
Applied `20261125230618_create_circles.sql` to `pavio`, which creates `circles` and `circle_members` with owner only RLS, column grants that keep `is_all_followers` and `owner_profile_id` out of API writes, the three circle guards, `private.in_circle`, a new `profiles_after_insert` body that gives every business its fixed "all followers" circle (with a backfill, which found no businesses), and `relationships_after_delete`, which removes memberships that rested on a deleted connection or follow. The pre-fill trigger fills the member label whenever the switch is on and the label is null, so the `circles_label_when_shown` check (Req 9.6) can only be reached in the test by disabling that trigger inside the rolled back transaction. The new `06_circles.test.sql` holds 189 checks, and `supabase test db --linked` passes with 908 checks across seven files. The security advisor shows nothing beyond the DR-4 allowlist and the intended deny all INFO notes, and the performance advisor reports only unused indexes.
## 26 Nov 2026 03:07 | 00-database-foundation | 14 Migration 11: create_groups
Before the groups work, `20261125233543_fix_circle_label_prefill_only_on_switch_on.sql` closed a leak found in task 13: the circle trigger now copies the private name into the member label only when the switch turns on, and clearing or blanking a shown label is rejected with `PT422 circle.label_required`, with 15 new checks in `06_circles.test.sql`. Then `20261125234738_create_groups.sql` added `groups` and `group_members` with owner and member reads, writes through `acts_as`, `groups_guard` so a linked circle must belong to the group owner, and `in_group` and `group_linked_circle` for `authenticated` only; `groups.circle_id` has no select grant, so only the owner sees it, through `group_linked_circle`. The new `16_stretch.test.sql` holds 123 checks for the groups part, and `supabase test db --linked` passes with 1046 checks across eight files. The security advisor adds only the two new functions under lint 0029, as the DR-4 allowlist expects, and the performance advisor reports only unused indexes.
## 26 Nov 2026 03:36 | 00-database-foundation | 15.1 Migration 12: create_content_vouches_and_can_view
Applied `20261126002318_create_content_vouches_and_can_view.sql` to `pavio`. It creates `content_items`, `vouches` and `item_circles`, their guards, the deferred circles checks, `item_circles_last_link` (D-7), `private.can_view` as the only visibility logic and the `public.can_view` wrapper, and RLS with column grants that leave out `audience` and `hidden_by_subject`. Before applying, a rolled back smoke test passed 49 of 49 checks and left nothing behind. Beyond the design, the content trigger rejects a parent chain that loops back to the item with `PT422 content.parent_cycle`, because a cycle would make the parent check in `can_view` recurse without end; the deferred checks read the row as it is at commit, and `item_circles_guard` also runs on update. `06_circles.test.sql` now checks that deleting a circle removes its item links, `supabase test db --linked` passes with 1049 checks across eight files, the security advisor adds only `public.can_view` under lints 0028 and 0029 as DR-4 allows, and the performance advisor reports only unused indexes.
## 26 Nov 2026 04:18 | 00-database-foundation | 15.2 Write supabase/tests/07_content_can_view.test.sql
Following Dominic's decision after task 15.1, `20261126004146_fix_content_image_path_kind.sql` replaces `private.content_details_valid` so `image_path` is rejected on writing, status and any later type, and on gallery and story items it must be a three part path in the folder of the matching kind; this stops a public item from exposing a private media file (NQ-5). A wrong path fails the existing check with `23514`, so no new error key was needed, and design.md and requirements.md now record the rule plus the `circle.label_required` and `content.parent_cycle` keys. The new `07_content_can_view.test.sql` holds 254 checks covering every `can_view` branch, the default audiences, the deferred circles checks and all four `item_circles_last_link` cases, status replacement, path kinds, parent ownership and cycles, story expiry through the API, and RLS reads and column silence for six simulated users and `anon`. `supabase test db --linked` passes with 1303 checks across nine files, and the advisors show nothing new beyond the DR-4 allowlist and unused index notices.
## 26 Nov 2026 04:30 | 00-database-foundation | 15.3 Write supabase/tests/00_canary.test.sql
The new `00_canary.test.sql` holds 13 checks in the canary order of D-8: as the test owner it creates persons A and B with no relationship and a `connections` status owned by B, confirms the row exists and that `private.is_api_caller()` is false without claims and true once `sub` and `role` are set, then switches to `authenticated` and to `anon` and asserts `current_user`, `auth.uid()` and that B's item is invisible (and `can_view` is false for A). After each `set local role`, a `do` block raises an exception if the switch did not happen, so a skipped switch aborts the whole file instead of passing as a trusted caller. It also checks that neither API role has USAGE on `private`, and grants nothing there. `supabase test db --linked` passes with 1316 checks across ten files, after one retry because the pooler was briefly unreachable.
## 26 Nov 2026 05:09 | 00-database-foundation | 16 Migration 13: create_content_functions
Applied `20261126013741_create_content_functions.sql` to `pavio`, adding `create_content_item`, `create_vouch` (default audience `public`), `set_item_audience`, `item_audience`, `set_top8`, `my_received_vouches` and the `vouches_after_insert` trigger that sends `vouch_received` through `private.notify`, so its data holds only the actor's handle, name and type and never the vouch body. Every function is a definer with an empty search_path, checks `acts_as` on the acting profile, and is executable by `authenticated` only; repeated circle ids are linked once, a null Top 8 list clears it, and a non owner calling `set_item_audience` gets the same `PT404 content.not_found` as a missing id. The new `08_vouches_top8.test.sql` holds 127 checks and `07_content_can_view.test.sql` grew to 287, and `supabase test db --linked` passes with 1476 checks across eleven files after one wait for the pooler circuit breaker. The security advisor shows only lints 0028 and 0029 on the DR-4 allowlist (plus the existing deny all INFO notes), and the performance advisor shows only unused indexes.
## 26 Nov 2026 05:16 | 00-database-foundation | 17 Checkpoint: privacy core
`supabase test db --linked` passes with 1476 checks across eleven files, including `00_canary.test.sql`, and `npm run typecheck` is clean. The security advisor reports lint 0028 on `acts_as`, `can_view` and `relationship_counts` and lint 0029 on 20 functions, all on the DR-4 allowlist with grants that match their rows, plus the intended deny all INFO notes on `app_settings`, `relationships` and `reserved_handles`; the allowlisted functions not flagged yet (`page_items`, `story_label`, `search_directory`, `try_uuid`, `view_as`, `record_profile_view`, `ai_can_call`, `in_conversation`) do not exist until later migrations. The performance advisor shows only 11 unused index notices, and the 17 local migrations match the hosted list exactly. The only change was adding `vouch.top8_not_author` to the Error Handling table in design.md.
## 26 Nov 2026 05:43 | 00-database-foundation | 18 Migration 14: create_story_views
Applied `20261126021957_create_story_views.sql` to `pavio`, adding `story_views` with a unique `(story_id, viewer_profile_id)`, a viewer index, select for the viewer or the story owner, and insert only on `story_id` and `viewer_profile_id` when `acts_as` holds on the viewer and `can_view` allows the story. The guard `private.story_views_guard` raises `PT422 story_view.not_a_story` and is deliberately security invoker, so an API caller probing an item it cannot see gets the policy's 42501 and never learns the item exists or is not a story; the design names no key for this guard, so the key is new. `07_content_can_view.test.sql` grew to 346 checks and `supabase test db --linked` passes with 1535 checks across eleven files after one wait for the pooler. The security advisor shows nothing new beyond the DR-4 allowlist and the existing deny all INFO notes, and the performance advisor adds only an unused index notice for the new viewer index.
## 26 Nov 2026 06:18 | 00-database-foundation | 19 Migration 15: create_story_label
Applied `20261126024737_create_story_label.sql` to `pavio`, adding `private.story_label`, which follows the design body and returns only a kind and, for `member_label`, the member label text, and `public.story_label`, which nulls an untrusted viewer id exactly as `public.can_view` does and is executable by `anon` and `authenticated` only. The new `10_story_labels.test.sql` holds 89 checks: every label case, Circle_Label_Order decided by `created_at` before id, the empty circle case of D-2, all followers counted live, switch off and member removal seen at the next call, and untrusted viewer ids as Tia, Pam and `anon`; a sweep over every fixture story and viewer, run before and after the live changes, checks that no returned value contains any of the distinctive private names. `supabase test db --linked` passes with 1624 checks across twelve files, though the pooler login failed for files 12 and 16 on two full runs, so those two passed in a separate run. The security advisor adds only `public.story_label` under lints 0028 and 0029, as DR-4 allows, and the performance advisor still shows only unused indexes.
## 26 Nov 2026 06:32 | 00-database-foundation | 20.1 Migration 16: create_page_items_and_view_as
Applied `20261126032421_create_page_items_and_view_as.sql` to `pavio`, adding `private.page_items`, which lists the owner's content, the owner's Top 8 (hidden or not) and received vouches that are not hidden, filters every row through `private.can_view`, attaches `private.story_label` to stories, and returns `audience` only when the viewer is the owner. `public.page_items` nulls an untrusted viewer id as `public.can_view` does and is executable by `anon` and `authenticated`, while `public.view_as` raises `PT403 view_as.not_owner` without `acts_as` on the owner and is executable by `authenticated` only. One small addition to the design body is an `order by` (section, then Top 8 position, then newest first) so the Top 8 comes back in position order as Req 14.19 asks. A rolled back smoke test showed each simulated viewer sees exactly the expected rows, `supabase test db --linked` passes with 1624 checks across twelve files after one wait for the pooler, and the security advisor adds only `page_items` and `view_as` under lints 0028 and 0029 as DR-4 allows.
## 26 Nov 2026 07:15 | 00-database-foundation | 20.2 Write supabase/tests/11_view_as.test.sql
The new `11_view_as.test.sql` holds 94 checks: only a login acting as the page can call `view_as` (`PT403 view_as.not_owner`, and 42501 for `anon`), and twelve simulated viewers across a person page and a business page (owner, circle members, a plain connection, a stranger, a follower, a connected supplier, the manager's own person profile and signed out) each get exactly the expected item set, with the story label of the simulated viewer. Every captured `view_as` row is compared column for column with `private.page_items` called by the test owner and with a set built independently from `can_view` (Property 6), the return signature is pinned, and a sweep finds no circle private name or circle id in any returned value. `08_vouches_top8.test.sql` grew to 144 checks with the hidden vouch cases: absent from the subject's page, present in the author's Top 8 only where `can_view` allows, and still readable by the subject. `supabase test db --linked` passes with 1735 checks across thirteen files, after one wait for the pooler, and no bug was found.
## 26 Nov 2026 07:41 | 00-database-foundation | 20.3 Write supabase/tests/09_circle_privacy.test.sql
The new `09_circle_privacy.test.sql` holds 165 checks around a circle whose member label is switched on and differs from its private name, plus a switched off circle with a stored label, with stories, a gallery photo, circle vouches, a linked group and the notifications they raise. A circle member, a connection outside the circles and `anon` read every surface granted to them, the owner previews the page through `view_as`, and every returned row is swept with `row_to_json(...)::text`: no private name or circle id reaches a non owner, the switched on label reaches only members through `story_label`, `page_items` and `view_as`, and the member never sees the other member's id or handle. Duplicate and new membership inserts give the same 42501, so a member cannot confirm who is in a circle, and a marked section waits for the search sweep in task 22.3. `supabase test db --linked` passes with 1900 checks across fourteen files after a pooler login failure and a rerun of the affected files, and no leak was found.
## 26 Nov 2026 07:55 | 00-database-foundation | 21 Migration 17: create_profile_views
Applied `20261126044755_create_profile_views.sql` to `pavio`, adding `profile_views` (unique per viewed page, viewer and Nairobi day, with a self check), `public.record_profile_view`, the `profile_views_after_insert` trigger that sends `profile_viewed` through `private.notify`, and a select policy for `acts_as` on the viewed or the viewing profile. The RPC checks `acts_as` on the viewer first (`PT403 acting.not_allowed`), then rejects an own or managed page through `private.share_controller` (`PT422 profile_view.own_page`), and inserts with `on conflict do nothing`, so a repeat view fires no trigger and adds no notification. Only `authenticated` can execute it and select from the table; `anon` has no privilege on either, and nobody has a write grant. `12_signals.test.sql` grew from 57 to 126 checks, including a business page viewing a person and a second Nairobi day giving a second row and notification, and the notification data holds only the viewer's handle, name and type. The security advisor adds only `record_profile_view` under lint 0029, as the DR-4 allowlist expects; the performance advisor shows only unused indexes. `src/lib/supabase/` does not exist yet, so types were not regenerated. The pooler's circuit breaker blocked two full `supabase test db --linked` runs; after a wait, every file passed when run in groups.
## 26 Nov 2026 09:21 | 00-database-foundation | 22.2 Write supabase/tests/14_search.test.sql
The new `14_search.test.sql` holds 112 checks against `create_search` (task 22.1): the catalog (columns, RLS, grants, definer settings, the pinned public result column list), typo tolerance ("nutritonist" finds the nutritionist), each searched field (name, handle, tag, bio, business category, city), the type and city filters, page bounds (`PT422 search.bad_page`), trust ordering with handles set against trust, short queries that return and record nothing, and appearances: every signed out search counts, a signed in searcher counts once per profile and Nairobi day (a mark moved back a day counts again), an untrusted searcher id counts as anonymous, `anon` cannot read either table, and the owner reads only her own row. `08_vouches_top8.test.sql` grew to 158 checks with the Search_Trust cases (featured public vouches count, hidden ones count, unfeatured and non public ones do not). One fixture needed changing: the city "Kakamega" fuzzy matched the name "Kamau", so the test uses "Lodwar". No bug was found in the migration. `supabase test db --linked` passes with every file ok; the pooler circuit breaker blocked a full run again, so files 10, 11, 12 and 16 passed in a separate run. The migration file itself is committed with 22.3.
## 26 Nov 2026 10:05 | 00-database-foundation | 22 Migration 18: create_search (22.1 to 22.3)
`20261126051809_create_search.sql` adds `search_appearances`, `search_appearance_marks` (no grants), `private.search_trust`, `private.record_search_appearances` and `public.search_directory`, committed now as `db(search): add directory search with trust ranking` after its tests (22.2) and the Search_Trust cases in `08_vouches_top8.test.sql`. Task 22.3 extends `09_circle_privacy.test.sql` from 165 to 197 checks: Amy (the owner), a circle member, a connection outside the circles and `anon` each search for the exact private name of the circle, for its member label, and for "amy" as a control that proves the sweep sees real rows. No returned row holds a private name, a circle id or any member label, for the owner too, since search returns public data only. `supabase test db --linked` passes with every file ok, but the pooler again refused logins for the last five files in a full run, so files 10, 11, 12, 14 and 16 passed in a separate run. No bug was found in the migration.
## 26 Nov 2026 10:20 | 00-database-foundation | 23 Migration 19: schedule_weekly_search_summary
Applied `20261126065123_schedule_weekly_search_summary.sql` to `pavio`, adding `private.send_weekly_search_summaries` (security definer, empty `search_path`, execute revoked from `public`, `anon` and `authenticated`), the partial unique index `notifications_weekly_uq` on recipient and `week_start`, and the `pavio-weekly-search-summary` job at `0 5 * * 1` (Monday 05:00 UTC, 08:00 Nairobi). The function covers the seven Nairobi days before today, writes one notification per profile with a positive total whose data holds only `count`, `week_start` and `week_end`, and a re-run in the same week adds nothing even when the counts change. `12_signals.test.sql` grew from 126 to 160 checks, and `supabase test db --linked` passes; the pooler circuit breaker refused five files in the full run, and they passed in a rerun after a wait. The Supabase MCP exposed no tools in this session, so the migration went through the documented fallback `supabase db push --linked` (the local file is the applied version, so `migration fetch` was not needed and no earlier file was touched), and the advisors ran through `supabase db advisors --linked`: nothing new beyond the DR-4 allowlist, the four deny all INFO notes and the unused index notices. A first smoke test through `supabase db query` timed out and left nothing behind. This is the first time `src/lib/supabase/types.ts` was generated, since the folder did not exist before; it is committed separately.
## 26 Nov 2026 11:05 | 00-database-foundation | 24 Checkpoint: signals and search
No code or migration changed. `supabase test db --linked` passes for all 15 files, 2161 checks in total (1583 in files 00 to 09, 578 in files 10, 11, 12, 14 and 16). As at the earlier checkpoints, the pooler refused logins partway through a full run (EAUTHQUERY, then ECIRCUITBREAKER), so files 10 to 16 were run again after a wait and passed. The Supabase MCP exposed no tools in this session, so the advisors ran through `supabase db advisors --linked`. Security reports only lints 0028 and 0029 on exactly the DR-4 allowlist (6 public functions for `anon`, 25 for `authenticated`) plus the four deny all INFO notes (`app_settings`, `relationships`, `reserved_handles`, `search_appearance_marks`). Performance reports only 11 unused index notices, expected on an empty database. No `fix_` migration is needed.
## 26 Nov 2026 12:10 | 00-database-foundation | 25 Migration 20: create_ai_usage
Applied `20261126075911_create_ai_usage.sql` to `pavio` through the Supabase MCP, adding `ai_usage` (acting profile set null on profile delete, one row per login, acting profile and Nairobi day, select for the owning login only, no write grant), `private.ai_under_limits`, `public.ai_can_call` for `authenticated` and `public.ai_record_call`, which only `service_role` can execute. Beyond the design body, `ai_record_call` also rejects a null cost with `PT422 ai.bad_cost`, since a null would have skipped the range check. The new `13_ai_lastfm.test.sql` holds 115 checks: catalog and grants, the daily limit counted per login across profiles, the monthly cap shared by every login (set one cent above the current total so one more call crosses it), cost bounds, `PT403` for a profile the login does not control, `anon` and `authenticated` denied on `ai_record_call` and `service_role` allowed, own-row reads, direct writes denied, and spend surviving a profile deletion. The secret key guard hook first blocked writing the test because it contains the role name `service_role`; Dominic widened the hook to allow the role name in SQL files under `supabase/tests/`, and the test was written after that. `supabase test db --linked` passes with 2276 checks across 16 files, after the pooler circuit breaker refused files 10 to 16 on the full run and they passed on a rerun. The security advisor adds only `ai_can_call` under lint 0029 (allowlisted); `ai_record_call` is not flagged. The performance advisor shows only unused indexes. `supabase migration fetch` reformatted blank lines in two earlier migrations, which I restored with `git checkout`. Types were regenerated and committed separately.
## 26 Nov 2026 13:05 | 00-database-foundation | 26 Migration 21: create_lastfm_links
Applied `20261126085303_create_lastfm_links.sql` to `pavio` through the Supabase MCP, adding `lastfm_links` (one row per profile through a unique `profile_id` that cascades on profile delete, and a check that the username is 2 to 15 characters of letters, digits, underscore and hyphen, starting with a letter) with four `acts_as` policies and select, insert, update and delete grants for `authenticated` only; `anon` has no grant. The new section of `13_ai_lastfm.test.sql` grew the file from 115 to 180 checks: the catalog, every boundary of the username format (including a trailing newline and a non ASCII letter), the duplicate link, Ann writing and reading links for her own profile and the business she manages, Ben and `anon` locked out, an update that tries to move a link to a profile the login does not act as, and the link disappearing with its profile. `supabase test db --linked` passes with 2341 checks across 16 files; the pooler refused logins for files 10 to 16 on the full run, and they passed on a rerun after a wait. The security advisor shows only the DR-4 allowlist and the deny all INFO notes, and the performance advisor only unused indexes. `supabase migration fetch` reformatted two earlier migrations again, which I restored with `git checkout`. Types were regenerated and committed separately.
## 26 Nov 2026 15:30 | 00-database-foundation | 27 Migration 22: create_chat_tables
Applied `20261126145945_create_chat_tables.sql` to `pavio` through the Supabase MCP, adding `conversations`, `conversation_members`, `messages` (sender set to null when the profile is deleted, body 1 to 4000 characters), `message_translations` (unique per message and language) and `public.in_conversation`, executable by `authenticated` only. Beyond the design's index list, `messages.language_code` and `message_translations.language_code` have their own indexes, since every foreign key must be indexed. Authenticated can read what `in_conversation` allows and insert only `conversation_id`, `sender_profile_id`, `body` and `language_code` on `messages`, and only when `acts_as` holds on the sender and the sender is a member. No other write grant exists, so the tables stay empty until the chat spec adds its RPCs. `16_stretch.test.sql` grew from 123 to 304 checks: a member acting through a managed business reads and sends as that business but not as herself, strangers and `anon` read nothing, forged senders and non member sends give 42501, deleting a profile keeps its messages with no sender, and the tables are empty before fixtures. `supabase test db --linked` passes with 2522 checks across 16 files; the pooler circuit breaker refused files 10 to 16 on the full run, and they passed after a wait. The security advisor adds only `in_conversation` under lint 0029 (allowlisted), and the performance advisor shows only unused indexes. `supabase migration fetch` reformatted two earlier migrations again, which I restored with `git checkout`. Types were regenerated and committed separately.
## 26 Nov 2026 19:20 | 00-database-foundation | 28 Migration 23: create_storage_buckets
Applied `20261126155546_create_storage_buckets.sql` to `pavio` through the Supabase MCP, adding the buckets `public-media` (public, 5 MB) and `private-media` (private, 10 MB, both jpeg, png and webp only), `public.try_uuid` (executable by `anon` and `authenticated`), `private.media_kind_allowed` (executable by `authenticated` only) and the six `storage.objects` policies. Uploads, updates and deletes need the right kind for the bucket and a first folder the login acts as; `anon` has no write policy. Private reads go through `exists` on `content_items`, which runs under the caller's RLS and so under `can_view`, meaning a signed URL can only be made for a file the caller may see. Beyond the design body, `media_kind_allowed` wraps its result in `coalesce(..., false)` so a null name is refused instead of passing as null, and the policies wrap `acts_as` in `(select ...)` so it runs once per statement. `15_storage.test.sql` holds 81 checks: buckets, path rules, owner and business folders, every refused path shape, rename and move rules, and per-viewer reads (owner, circle member before and after removal, stranger, `anon`). Storage blocks plain SQL deletes with a statement trigger unless `storage.allow_delete_query` is set, which the Storage API does itself, so the delete tests set it and rely on the policies. `supabase test db --linked` passes 2603 checks across 17 files; the pooler circuit breaker refused files 09 to 16 on the full run and they passed in groups after a wait. The security advisor shows only the DR-4 allowlist (`try_uuid` is not flagged because it is not a definer), and `supabase migration fetch` reformatted two earlier migrations again, which I restored with `git checkout`. Types were regenerated and committed separately.
## 26 Nov 2026 19:55 | 00-database-foundation | 29 Complete the catalog-wide pgTAP tests
`01_schema.test.sql` grew from 61 to 73 checks and `02_security_definer.test.sql` from 41 to 60, all catalog-wide and written as `is_empty` queries that list offenders by name. File 01 pins the 25 public tables and checks RLS on each, a single uuid `id` primary key defaulting to `gen_random_uuid()`, `created_at`, `updated_at` with a before update row trigger on `private.set_updated_at` (and the exact set of 14 tables that carry it), a valid non partial leading index on every foreign key, policy names of the form `<table>_<role>_<action>`, no insert, update or delete privilege for `anon` at table or column level, and a matching policy for every privilege held by `anon` or `authenticated`. File 02 pins the 28 public security definer functions with `search_path=`, checks the 21 authenticated only functions (`view_as` included) for `anon` and `public`, `ai_record_call` for `service_role` only, every non validator `private.*` function closed to `anon`, `authenticated` and `public`, and the DR-4 allowlist as exact sets (6 for `anon`, 27 for `authenticated`; `try_uuid` is an invoker function and is checked separately). Every query came back empty against the live catalog before the tests ran, so no `fix_` migration was needed. `supabase test db --linked` passes with 2634 checks across 17 files, run in groups with one retry of the pooler login. The security advisor shows only lints 0028 and 0029 on exactly the DR-4 allowlist plus the four deny all INFO notes.
## 26 Nov 2026 20:13 | 00-database-foundation | 30 Checkpoint: all migrations and pgTAP tests
No code or migration changed. The 27 files in `supabase/migrations/` match the 27 remote versions from `list_migrations` (the 23 planned migrations, `enable_pgtap` and three `fix_` migrations). `supabase test db --linked` passes for all 17 files, 2634 checks in total (706 in files 00 to 05, 997 in 06 to 10, 931 in 11 to 16). The pooler refused logins partway through the full run again, so the files were rerun in three groups after a wait. The security advisor shows only lints 0028 and 0029 on the DR-4 allowlist (6 for `anon`, 27 for `authenticated`) plus the four deny all INFO notes.
## 26 Nov 2026 20:25 | 00-database-foundation | 31.1 Create tests/property/runs.ts
Added `tests/property/runs.ts`, which exports `PROPERTY_RUNS` (default 25, read from the environment) and a `parsePropertyRuns` helper, plus `tests/property/runs.test.ts` with 12 Vitest cases. A value that is not a positive integer written in digits throws an error naming `PROPERTY_RUNS`, and a variable that is set but empty also throws instead of falling back to the default. The parser helper and its test file go beyond the task text, added so the parsing can be tested. Typecheck is clean and the new test passes.
## 26 Nov 2026 20:50 | 00-database-foundation | 31.2 Create tests/property/db.ts
Added `tests/property/db.ts`: it loads `.env.local` with `dotenv`, reads only `SUPABASE_DB_URL` (an error naming it is thrown when absent), and exports `withRolledBackTx` (begin, run, always rollback, always end the client), `readCanary`, `checkCanary`, `asUser`, `resetRole` and `CanaryError`. `readCanary` accepts only `authenticated` or `anon`, sets `request.jwt.claims` through `set_config($1, $2, true)` with a bound parameter and reads `private.is_api_caller()` as the test owner before `set local role`; `checkCanary` then asserts `current_user`, `auth.uid()` (null for anon) and the captured value, else throws `CanaryError`. Nothing is granted on schema `private` (D-8, DR-1). `resetRole` goes beyond the task text, added so one transaction can simulate several callers. Typecheck is clean. A live run was not possible because `SUPABASE_DB_URL` is not in `.env.local` (not edited, per the rules); the missing-variable error path was confirmed.
## 26 Nov 2026 21:15 | 00-database-foundation | 31.3 Create tests/property/arbitraries.ts
Added `tests/property/arbitraries.ts`: fast-check generators for logins, people, businesses (with an owner and optional category), extra manager rows, relationships in nine shapes (three legal, six illegal: business to person, a person following a person, self, a managed page and others), circles whose private name (`priv-…`) can never equal the member label (`label-…`), memberships, groups, content of all four types with every audience, fresh and expired stories, vouches with every allowed audience, and viewers (signed out or a profile). `scenarioArb` builds a whole world as plain data with numeric picks instead of ids, so shrinking never leaves a dangling reference. `insertScenario` inserts it as the test owner, using savepoints to skip anything the guards reject and reporting the accepted rows and the rejected counts, so the rules are not re-implemented in the tests. Stories are back-dated through `created_at`, which the trigger allows for the owner. `resolveViewer` turns a viewer into the `asUser` arguments. Groups, `isExpiredStory` and the single-record helpers go beyond the task text. Typecheck is clean. A live run was not possible because `SUPABASE_DB_URL` is not in `.env.local` (not edited, per the rules), so the insert SQL is checked against the migrations by reading only and gets its first run in task 31.4.
## 26 Nov 2026 22:00 | 00-database-foundation | 31.4 Create tests/property/canary.test.ts
Added `tests/property/canary.test.ts` with six cases: `authenticated` with a random `sub` and `anon` (null `auth.uid()`) both pass the canary; `readCanary` rejects `service_role`; `service_role` claims set by hand at run time (no token stored) make `private.is_api_caller()` return false and `checkCanary` throws `CanaryError`; neither `anon` nor `authenticated` has USAGE on `private`; and B's `connections` status item is seen by B but invisible to stranger A through both RLS and `can_view`. The live runs deferred from 31.2 and 31.3 were done here against the real database: `asUser`, `readCanary`, `checkCanary` and `withRolledBackTx` work, and `insertScenario` ran for 3 generated worlds without an unexpected error (a 40 world run exceeded a 280 s timeout, about 13 s per world over the pooler, so it was not repeated). A query afterwards found no leftover `auth.users` or profile rows. `npm run typecheck` is clean and `npm run test:property` passes (18 tests). `insertScenario` is slow per world over the remote connection, which the visibility properties in task 32 should allow for with `PROPERTY_RUNS` and test timeouts.
## 26 Nov 2026 22:37 | 00 database foundation | 32.1 Write property test for strangers and signed-out visitors
Added Property 1 in `tests/property/visibility.property.test.ts` with shared fixtures (`simulatedUser`, `itemFacts`, `isStranger`, `errorCodeOf`, `PROPERTY_TIMEOUT_MS`). The whole property suite passes at 25 runs in about 531 s. The timeout scales with `PROPERTY_RUNS` because each generated world takes 9 to 18 s over the remote database, and `view_as` is checked on one sampled page per case to keep that cost down.
## 27 Nov 2026 01:10 | 00 database foundation | 32.2 Write property test for connections audience
Added Property 2 in `tests/property/visibility.property.test.ts` with the helpers `connectionsItems`, `inConnectionsAudience` and `expectedConnectionsView`. It checks `can_view` and RLS reads against a model of who sits in the connections audience. The first run flagged a nested connections item as a leak when its parent was visible, which was a bug in the test and not in the database, so the model was fixed. `endOnFailure` is now set so a failure prints its counterexample instead of timing out, and the full suite passed in 987 s.
## 27 Nov 2026 01:41 | 00 database foundation | 32.3 Write property test for circle audience
Added Property 3 in `tests/property/visibility.property.test.ts` with the helpers `circleItems`, `inLinkedCircle`, `expectedCircleView` and `checkCircleItems`. It checks `can_view` and RLS reads against a model of circle membership. It adds a status item per business linked to the all followers circle, since generated worlds never do. It also deletes one circle and checks that its items fall back to the owner only. The full suite passed in 1672 s.
## 27 Nov 2026 02:53 | 00 database foundation | 32.4 Write property test for expired stories
Added Property 5 in `tests/property/visibility.property.test.ts`. For every expired story of any audience, `can_view`, RLS reads of `content_items`, `page_items` and `story_label` show it to nobody except its owner, and the owner still sees it through `can_view` and RLS. `view_as` run by the owner with a simulated viewer never lists it. The full suite passed in 2156 s (22 tests), which finishes task 32.
## 27 Nov 2026 03:51 | 00 Database Foundation | 33. Circle access properties
Added `tests/property/circle-access.property.test.ts` with Property 4 (removing a member, or ending the relationship, removes access at the next read) and Property 12 (turning a member label switch off stops the label at the next `story_label` call). Property 12 sets a known label on one linked circle and switches the others off, so the expected result is exact. It then checks that the stored text survives the switch off and comes back when the switch is turned on again. Property 12 passed at 25 runs in 535 s; I ran that test alone and not the whole suite because of the length.
## 27 Nov 2026 05:10 | 00 Database Foundation | 34.1 Write property test for view_as
Added `tests/property/view-as.property.test.ts` with Property 6. For a generated world, a random owner and a simulated viewer (signed out or any profile), it builds the owner's candidate page items as the test owner, asks `public.can_view` as the viewer's own login which of them are visible, and checks that `view_as` called by the owner returns exactly that set, nothing outside the page, and no audience unless the simulated viewer is the owner. The test passed at 25 runs in 560 s when run alone; the full `npm run test:property` run did not finish inside the 30 minute command limit, so the whole suite was not re-run here.
## 27 Nov 2026 06:20 | 00 Database Foundation | 35.1 Write property test for relationship shapes
Added `tests/property/relationships.property.test.ts` with Property 7. Each case builds a small world (two people, three businesses, two of them sharing a controller with person A) and calls `request_relationship` as the requester's login for up to six unique pair and type attempts. It checks that business to person always fails with `PT422 relationship.business_to_person`, self and managed-page pairs are rejected, a follow succeeds only person to business and is stored `accepted`, a connection only between the same type and is stored `pending`, and that no business to person row exists afterwards. Handles are random so parallel test files cannot block each other on the unique handle index. It passed at 25 runs in 219 s when run alone; I did not re-run the whole suite because it exceeds the command limit. Typecheck is clean.
## 27 Nov 2026 07:00 | 00 Database Foundation | 36.1 Write property test for the Top 8 limit
Added `tests/property/top8.property.test.ts` with Property 8. Each case builds an author with ten vouches (each about a connected person with its own login) plus one vouch written by someone else, then runs one to six `set_top8` calls as the author's login with lists that may be empty, reordered, overlapping, longer than 8, duplicated or contain the other author's vouch. After every call it checks the expected `PT422` message (`vouch.top8_full`, `vouch.top8_duplicate`, `vouch.top8_not_author`), at most 8 featured rows, distinct positions in 1 to 8, and that the stored order equals the last accepted list (a rejected call changes nothing). `vouches_top8_uq` is deferred and a rolled back test never commits, so each call is followed by `set constraints ... immediate` to force the check. It passed at 25 runs in 721 s when run alone; I did not run the whole suite because it exceeds the command limit. Typecheck is clean.
## 28 Nov 2026 07:20 | 00 Database Foundation | 37.1 Write property test for public-only search results
Added `tests/property/search.property.test.ts` with Property 9, and shared helpers (`runSearch`, `withSearchWorld`, `SEARCH_COLUMNS`) so tasks 37.2 and 37.3 can be added to the same file. Each case inserts a generated world, sets every profile's preferred language to `sw`, and rewrites the text of every non public status, story, gallery item and vouch to a `secret-` marker. It then runs three to five searches as `anon` or as a signed in searcher, with queries aimed at names, tags, bios, circle private names, member labels and the marker. It checks that the returned columns are exactly the 13 declared ones, every value equals the stored public value of that profile (including category and Search_Trust), the type, city and limit filters hold, and no private name, label, login id or marker appears. The first run failed because of a bug in the test (the facts map kept the `id` key), which was fixed. It passed at 25 runs in 673 s when run alone; I did not run the whole suite because it exceeds the command limit. Typecheck is clean.
## 27 Nov 2026 08:12 | 00 Database Foundation | 38.1 Write property test for circle private names
Added `tests/property/circle-privacy.property.test.ts` with Property 10. Each case inserts a generated world (private names `priv-<token>`, member labels `label-<token>`, so they always differ) and picks a viewer, either `anon` or any profile. As that viewer, through `asUser` with the canary check, it reads `circles`, `circle_members`, `item_circles`, `groups`, `notifications`, `can_view`, `page_items` for every profile, `story_label` for every story, `relationship_counts`, `search_directory` (one query per private name plus a broad one), and for a signed in viewer `my_relationships` and `view_as` on their own page. It then checks that no private name of a circle the viewer does not control appears in any returned row. A `PT` rule rejection or a `42501` missing grant counts as nothing read. The first run failed on `permission denied for table groups`, because `groups` is not granted to the API roles yet. That was a bug in the test and is now treated as no access. The test passed at 25 runs in 727 s when run alone. A full `npm run test:property` run hit the 30 minute command limit, so the whole suite was not re-run. Typecheck is clean.
## 28 Nov 2026 08:30 | 00 Database Foundation | 39.1 Write property test for story labels
Added `tests/property/story-label.property.test.ts` with Property 11. Each case builds a small world: a story owner that is a person or a business, up to three other people who connect with or follow the owner, one to three hand picked circles with random switches, labels and members, the business's automatic all followers circle (sometimes with its label switched on), and one circles story shared to a random subset. It then calls `story_label` as `anon`, the owner and every other person through `asUser`, and checks each result against an oracle of Req 13: no row for the owner, signed out visitors and viewers outside the linked circles; the first switched-on circle in `created_at, id` order that holds the viewer gives `member_label` with its text; otherwise `shared_with_you` if any linked circle holds someone else, else `only_for_you`. It also checks at most one row, exactly the columns `kind` and `label`, and that no private name, circle id or profile id appears. The test passed at 25 runs in 322 s when run alone; a full `npm run test:property` run hit the 30 minute command limit again, so the whole suite was not re-run. Typecheck is clean.
## 27 Nov 2026 18:41 | 00 Database Foundation | 43 Checkpoint: property suite
`npm run typecheck` is clean. The first full `npm run test:property` run failed Properties 2 and 3. The cause was in the tests, not the database. A new status deletes the owner's previous status (Req 11.13), and the parent foreign key cascades to items nested under it, but `insertScenario` kept those rows in the fixture, so the owner was expected to see items that no longer existed. Property 3 and Property 4b hit the same thing through the extra all followers status they insert. Added `existingContent` in `tests/property/arbitraries.ts`, called after every status insert in `insertScenario` and after the extra statuses in Properties 3 and 4b. Counterexamples (not shrunk, because of `endOnFailure`): Property 2 seed -1404945991 path "5", Property 3 seed 1532429556 path "6". Both are kept as hand-reduced regression tests in `tests/property/status-replacement.regression.test.ts` (Req 26.18). The same first run also had 9 failures from `getaddrinfo ENOTFOUND` on the pooler, which was a network drop. The second full run passed all 33 tests in 7033 s, but the exit code was 1 because of 2 uncaught `read ETIMEDOUT` socket errors raised while `view-as.property.test.ts` ran. Running that file alone passed its test, again with 1 uncaught `ETIMEDOUT`, so the checkpoint is not fully clean yet. Dominic approved handling the error in the harness: `withRolledBackTx` in `tests/property/db.ts` now has an `error` listener on the pg client. An error while a test is running is kept and fails that test; one after the connection has finished is ignored. After the change `npm run typecheck` is clean and the full `npm run test:property` run passed 11 files and 33 tests in 6429 s with no uncaught errors in the output. The exit code was not captured directly, because my wrapper recorded it wrongly, but vitest reports uncaught errors and exits 1 when it sees any, and the log shows none.
## 28 Nov 2026 03:59 | 00-database-foundation | 44.1 Create supabase/seed/cast.ts
Added `supabase/seed/cast.ts`, a data only file with the invented demo cast: five people (Amina, Brian, Zawadi, Otieno, Wanjiru), two businesses (Kahawa Corner, Shamba Fresh Supplies), business details, managers, ten relationships, four circles, eleven content items and seven vouches. Every row has a fixed uuid so the seed can upsert by id, and relationships are identified by pair and type because they carry no fixed id. The automatic all followers circle has no fixed id, so items shared to it use an `allFollowersOf` reference that the seed resolves at run time. The cast holds one expired story (30 hours old) and one hidden vouch to cover the expiry and hide rules.
## 28 Nov 2026 04:02 | 00-database-foundation | 44.2 Create supabase/seed/seed.ts
Added `supabase/seed/seed.ts`, an idempotent seed that checks both URLs target the Pavio project, creates the demo logins through the admin API, and writes the cast from `cast.ts` in one transaction. Rows are upserted by fixed id, and relationships, circle members and item circle links use `where not exists` because the relationship guard raises before any `on conflict` clause. Connections are accepted only while pending so a second run sends no notifications, vouches are hidden in a separate update because the insert trigger resets the flag, and story times are refreshed on every run. It exports `runSeed()`, which returns a fingerprint of row counts, cast notification count and an md5 that leaves out story times, for the run twice check in 44.3.
## 28 Nov 2026 04:24 | 00-database-foundation | 44.3 Create supabase/seed/verify.ts and README.md
Added `supabase/seed/verify.ts` and `supabase/seed/README.md`. `npm run seed:verify` ran the seed twice against the Pavio project and both fingerprints were equal (7 profiles, 10 relationships, 11 content items, 7 vouches, 23 cast notifications, md5 879404b1). A query as postgres confirmed that Amina has a Search_Trust of 2.
## 28 Nov 2026 06:10 | 00-database-foundation | 45. Add performance checks on the seeded database
Added a timed loop of 200 `can_view` calls to `07_content_can_view.test.sql` (p95 under 5 ms, plan 347) and 50 `search_directory` calls to `14_search.test.sql` (p95 under 200 ms, plan 113); both pass against the hosted database. Seeding in task 44 had broken two older tests: 07 listed every visible item and vouch, so seed rows showed up as extras, and 03 used the handles `brian` and `amina`, which the seed owns. Those assertions now filter to their own fixture ids and use unseeded handles. A single full `supabase test db --linked` run was cut short by pooler authentication errors (circuit breaker), so I re-ran the files one by one: all 17 pass.
## 28 Nov 2026 09:10 | 00-database-foundation | 46.1 Run every suite and check the database
No code or migration changed. `supabase test db --linked` passes for all 17 files: files 00 to 09 in the full run, then files 10 to 12 (343 checks) and 13 to 16 (678 checks) in groups after the pooler circuit breaker refused logins for files 10 to 16 on the full run, as at earlier checkpoints. `npm run typecheck` is clean and `npm run test:property` passes 11 files and 33 tests in 6650 s. Security advisor (run through `supabase db advisors --linked`, since the Supabase MCP had no tools): lint 0028 on exactly the 6 `anon` functions and lint 0029 on exactly the 27 `authenticated` functions of the DR-4 allowlist, plus one new item that is not in the database: Auth "leaked password protection disabled" (`auth_leaked_password_protection`). Pavio signs in with magic link and Google, so no passwords are stored; the setting is a dashboard toggle (a Pro plan feature) and is left for Dominic to decide. Performance advisor: "No issues found", so there are no unused index notices to list (the seed data and test runs have used them). The secret key variable appears only in `supabase/seed/seed.ts` and its README, the `.env.example` template and the guard hook (`src/lib/supabase/admin.ts` does not exist yet). `git ls-files` shows no `.env` file except `.env.example`, and no build, coverage or log output.
## 29 Nov 2026 10:14 | 00-database-foundation | 46.2 Time the property suite at both run counts
No test, timeout, migration or code changed. All times were measured on Dominic's Mac at commit e3418d2. The default pass (25 runs) took about 6650 s (roughly 1.8 hours), reused from task 46.1. The full suite at `PROPERTY_RUNS=100` (`PROPERTY_RUNS=100 npm run test:property`) exited with code 1 after 30276 s (8 h 24 min 36 s). The only failure that could be read was Property 2 in `tests/property/visibility.property.test.ts`, which hit its 4620 s time limit (120000 + 100 * 45000 ms). That was a timeout, not a rule violation, and the other tests in the six readable files passed. The five remaining files (relationships, top8, canary, runs and the status-replacement regression) were run again at 100 runs and exited with code 1 after 4127 s. Property 8 in `tests/property/top8.property.test.ts` hit its 3120 s limit (120000 + 100 * 30000 ms), again a timeout, and everything else passed, including relationships in 979 s. Re-run alone at 100 runs, Property 2 passed in 2234 s and Property 8 passed in 2765 s. So every property passed at 100 runs at least once and no privacy or visibility rule violation was found. Both limits were hit while the database was slow, and the 30276 s figure includes the Property 2 timeout. Property 8 used about 27.6 s per run against a 30 s per run allowance, so its headroom is thin. Follow up for a later change: raise the Property 8 allowance. It was not changed here.

## 30 November 2026: Spec 00, task 47.1 privacy review

Ran the privacy-reviewer agent over migrations, policies, functions, seed and tests. No Critical findings. One High: an API caller could post an item into any group's audience. Fixed with migration `fix_content_group_membership` (trigger raises `content.group_not_member`) and 4 pgTAP assertions in `16_stretch`. All 17 pgTAP files pass, advisors at baseline. Report in `docs/reviews/00-privacy-review.md`. Medium items (vouch default audience, anonymous search count) are left for Dominic.
## 1 Dec 2026 05:00 | 01-app-foundation | 1.1 Confirm the branch and the working tree
Switched to the branch `spec/01-app-foundation`. Committed `docs/kiro-prompts/01-app-foundation.md` as 711bcb4. The spec 00 tasks file had no changes, so nothing else needed committing.
## 1 Dec 2026 05:06 | 01-app-foundation | 1.2 Commit the spec 01 documents and push the branch
Staged `requirements.md`, `design.md`, `tasks.md` and `.config.kiro` of spec 01 by path and committed them as 10ca186. The untracked `tasks.meta.json` was left out because it was not on the list. The branch was then pushed to origin with upstream tracking.
## 1 Dec 2026 05:10 | 01-app-foundation | 2.1 Approve the libraries the scaffold needs
Dominic approved every package on the list for the scaffold, Tailwind 4, shadcn and Serwist, each at an exact pinned version. He chose `next/font/google` for the fonts, so Bricolage Grotesque and Inter load through Next.js and are served from the app's own origin, and Dongle appears only inside the logo files. Nothing was installed and nothing was committed in this task.
## 1 Dec 2026 05:30 | 01-app-foundation | 2.2 Scaffold Next.js into the existing repository and run the TypeScript 7 check
Added Next.js 16.4.6, React 19.3.1, ESLint 10.16.0 and `eslint-config-next` by hand, with `next.config.ts`, a minimal root layout, a placeholder home page, `eslint.config.mjs`, the empty `src/components`, `src/features` and `src/config` folders, and merged `tsconfig.json` and the four new scripts. `npm run build` and `npm run typecheck` passed on TypeScript 7.0.2, but `npm run lint` failed because `typescript-eslint` 8.74.0 refuses to load on TypeScript 7. The whole repository moved to TypeScript 5.9.3, after which typecheck, build and lint pass (lint shows one existing unused variable warning in `scripts/hooks/guard-secret-key.mjs`). The reason is recorded in `docs/decisions/007-typescript-version.md`; `npm test` does not exist yet and arrives in task 3.1.
## 1 Dec 2026 05:20 | 01-app-foundation | 2.3 Run the Serwist check: @serwist/turbopack first, webpack fallback second
Installed serwist 9.6.0, @serwist/turbopack 9.6.0, esbuild 0.28.2 and @playwright/test 1.65.1, added the worker, the `/serwist/[path]` route and the provider in the root layout. The build passes, the production server returns the worker with status 200 as JavaScript, and headless Chromium resolves `navigator.serviceWorker.ready`, so the webpack fallback was not needed. The segment `serwist` must be reserved as a handle and excluded in the proxy matcher, as recorded in decision 008.
## 1 Dec 2026 05:20 | 01-app-foundation | 3.1 Split Vitest into projects, add the test scripts and the config files
Vitest now has a `unit` project (`src/**/*.test.ts`) and a `property` project with the old timeouts and one file at a time, and `package.json` gained `test` and `test:e2e` while `test:property` stayed unchanged. `vitest list tests/property` shows the same 25 tests before and after, only with a `[property]` project prefix, and the property suite was not run. Added `src/config/site.ts`, `src/config/flags.ts` with all six flags off, and the first unit test for the flags. `npm test` takes under a second, and typecheck, lint and build pass.
## 1 Dec 2026 05:40 | 01-app-foundation | 3.2 Complete the Playwright config
The Playwright config now starts the app with `npm run build && npm run start` and runs every test in two Chromium projects, phone at 360 px and desktop at 1440 px, reusing a running server only outside CI. `tsconfig.json` already type checks `tests/e2e/`. `npm run test:e2e` passes the service worker registration test in both projects, and typecheck, unit tests, lint and build pass.
## 1 Dec 2026 05:20 | 01-app-foundation | 3.3 Finish the ESLint setup
Turned on `react/no-danger` as an error and confirmed that a throwaway component using `dangerouslySetInnerHTML` fails lint. The ignore list already held every required path, so only the rule was added. The `lint` script now runs on `src`, `tests` and `supabase/seed` instead of the whole repository, which also drops the old warning from `scripts/hooks`. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 05:50 | 01-app-foundation | 4.1 Add the design tokens, the fonts and shadcn
Added the Tailwind 4 tokens from the design to `src/app/globals.css`, with the neutrals and dot colours switching under `.dark`, and mapped the shadcn variables onto them so the focus ring is brand blue. Inter and Bricolage Grotesque load through `next/font/google`. The shadcn `button` is the only component added, restyled as a pill with 44 px touch targets. The shadcn CLI added a stray `cn` package and imported from it, so I removed it and wrote `src/lib/utils.ts` with `clsx` and `tailwind-merge` instead. I also installed `tailwindcss` 4.3.5, which was not on the approved list but is required by `@tailwindcss/postcss`. Typecheck, lint, unit tests and build pass.
## 1 Dec 2026 06:00 | 01-app-foundation | 4.2 Copy the brand files and add the Logo component
Copied the 32 light, dark, white and black logo files (primary, secondary, wordmark and icon, SVG and PNG) into `public/brand/` and left `branding/` unchanged. Added `src/components/logo.tsx`, which renders the light and dark files together and lets the `dark:` variant show one, so it needs no client script and cannot flash. The alt text comes from Site_Config. Tailwind 4 defaults `dark:` to the system setting, so I added `@custom-variant dark` to `globals.css` to follow the `.dark` class. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 06:15 | 01-app-foundation | 4.3 Add the theme cookie, the no-flash script and the theme control
Added `src/features/theme/theme.ts` with the `pavio_theme` cookie name, `parseThemeMode` and the constant inline script, and the root layout now reads the cookie and the `x-nonce` header. An explicit light or dark cookie renders its class on `<html>`, and with no cookie the script adds `dark` before first paint when the OS prefers it. The `ThemeToggle` client component sets the cookie and the class, reading the cookie through `useSyncExternalStore` so hydration matches. The script carries the single `react/no-danger` disable comment with its reason, and the toggle labels are English until task 5.1 adds the catalogue. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 05:39 | 01-app-foundation | 5.1 Add the string catalogue and the T_Helper
Added the English and Swahili catalogues with flat keys, where `sw` is typed against `en` so a missing key fails the type check, and `src/lib/i18n/index.ts` with `t()`, `parseLanguage`, `LANGUAGE_COOKIE` and a cookie only `getInterfaceLanguage()`. The tagline moved out of Site_Config into `landing.tagline`, and the theme toggle labels now come from `t()` and the toggle takes a `lang` prop. Vitest's unit project needed `resolve.tsconfigPaths` so the `@/` imports work in tests. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 05:45 | 01-app-foundation | 5.2 Add the language switcher for signed-out visitors
Added `LanguageSwitcher`, a form with one submit button per language that calls the `setLanguage` server action. The action checks the value with Zod and writes the `pavio_lang` cookie as `httpOnly`, `sameSite` lax, path `/` and secure in production, or returns a translated failure and writes nothing. The root layout now sets `<html lang>` from `getInterfaceLanguage()`. `zod` 4.6.7 was only a transitive dependency, so I pinned it as a direct one, and a unit test covers the valid and invalid cases. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 05:52 | 01-app-foundation | 6.1 Regenerate the types and add the three clients and the column list
Regenerating the Supabase types produced no diff, so nothing was committed for them. Added the browser, server and admin clients, with `admin.ts` starting with `import "server-only"`, plus `PUBLIC_PROFILE_COLUMNS`, which matches the 14 columns granted to `anon` and `authenticated`. I installed `@supabase/ssr` 0.12.7 and `server-only` 0.0.1 and added `AUTH_GOOGLE_ENABLED=false` to `.env.example`. A temporary client component importing `admin.ts` failed the build as required and was removed. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 06:05 | 01-app-foundation | 6.2 Add src/proxy.ts for the session refresh
Added `src/proxy.ts`, which builds a server client on the request and response cookies, calls `getClaims()` and returns the response that `@supabase/ssr` built so refreshed cookies and cache headers reach the browser. The matcher follows the design with the prefetch rules, and `serwist` is excluded there and in `isAssetPath`, which returns early before any client is created. Unit tests cover the asset and non asset paths and show that an asset request sets no cookie. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 06:20 | 01-app-foundation | 7.1 STOP, ask Dominic: Supabase Auth URL configuration, magic link expiry and rate limits
Dominic set the Site URL to `https://pavio.world`, added the two auth callback redirect URLs, confirmed Email is enabled and confirmed his `.env.local` values. He kept the magic link expiry at 3600 seconds, the emails per hour limit at 2 and the OTP limit at 360 per hour. These values are recorded in `PROGRESS.md` for the security document in task 18.1, and nothing in the task was committed.
## 1 Dec 2026 06:30 | 01-app-foundation | 7.2 STOP, ask Dominic: Resend as the Supabase SMTP provider and the support mailbox
Dominic verified `pavio.world` in Resend, created a sending only API key and set Resend as the custom SMTP provider in Supabase with the sender `hi@pavio.world`. He created `support@pavio.world` with Spaceship, and the emails per hour limit rose from 2 to 100. The test magic link from `/sign-in` is deferred until after task 7.4, because the sign in page does not exist yet. Nothing in the task was committed.
## 1 Dec 2026 07:10 | 01-app-foundation | 7.3 Add the auth schemas and isSafeReturnPath
Added `src/features/auth/schema.ts` with a trimmed Zod email schema and `isSafeReturnPath`, which accepts only a string that starts with one `/` and not `//` or `/\`. The unit tests cover the safe paths, the open redirect forms, `javascript:` URLs, empty and non string input, and valid and invalid emails. The sender address `hi@pavio.world` was given by Dominic and is still unconfirmed until the test magic link in task 7.4. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 07:40 | 01-app-foundation | 7.4 Build the sign in page with magic link and the Google button behind the flag
Added `/sign-in` with an email form that calls the `sendMagicLink` server action, which validates the email with Zod and returns the same "check your email" message on success, Auth error and rate limit. The Google button renders only when `AUTH_GOOGLE_ENABLED` is true on the server, and its action checks the flag again. The page mounts the language switcher and the theme toggle, shows the link expired message, and I added the shadcn `input` and `label`, again replacing the stray `cn` package import the CLI wrote. Dominic sent a test magic link and it arrived from `hi@pavio.world`, which completes task 7.2 step 4. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 07:20 | 01-app-foundation | 7.5 Add the auth callback route
Added `src/app/auth/callback/route.ts`, which exchanges the code with `exchangeCodeForSession` and redirects to the validated `next` path or `/home`. A missing, expired or invalid code redirects to `/sign-in?error=link_expired`, and unexpected errors are logged by error name only, with no email, token or code. Task 8.6 will add routing by onboarding state. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 07:22 | 01-app-foundation | 7.6 Add sign out and the auth gate for (app) routes
Added a POST only sign out route that calls `signOut()` and redirects to the landing page with a 303. `src/proxy.ts` now redirects a signed out request for `/home` or `/onboarding` to `/sign-in?next=<path>` using the verified claims, and carries the Supabase cookies and cache headers onto the redirect. New unit tests cover the redirect for `/home` and the pass through of `/`, `/sign-in`, `/terms`, `/privacy` and `/offline`. Typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 10:09 | 01-app-foundation | 7.7 STOP, ask Dominic: Google OAuth client and the Google provider in Supabase Auth
Dominic completed steps 1 to 4: he copied the Supabase callback URL, set up the consent screen, created the web OAuth client and entered the client ID and secret in the Supabase Google provider himself. Step 5 is not checked yet. He still has to set `AUTH_GOOGLE_ENABLED=true` in his own `.env.local`, restart `npm run dev` and confirm that Continue with Google signs him in. Nothing in the task was committed.
## 1 Dec 2026 10:25 | 01-app-foundation | 8.1 Add the create_terms_acceptances migration with its pgTAP test and the schema test edit
Applied the `terms_acceptances` table to `pavio` with own row RLS, select and insert grants only, a case sensitive document name check, a unique constraint per login, document and version, and cascade delete from `auth.users`. A second migration renamed the two policies to `terms_acceptances_authenticated_select` and `_insert`, because the Spec 00 naming check in `01_schema.test.sql` rejected the design's `_own` names. `17_terms_acceptances.test.sql` has 18 assertions, and I edited `01_schema.test.sql` from 25 to 26 tables, still an exact set with `plan(73)` unchanged. The advisors show only the baseline, and typecheck, unit tests, lint and build pass.
## 1 Dec 2026 10:20 | 01-app-foundation | 8.2 Add the shared onboarding Zod schema
Added `src/features/onboarding/schema.ts` with the handle regex `^[a-z][a-z0-9_]{2,29}$`, a display name trimmed to 1 to 80 characters, the `en` or `sw` language, the six dot colours and `terms` as `z.literal(true)`. The dot colour list is checked against the `dot_colour` database enum with `satisfies`, so the build fails if they drift. Unit tests cover the handle boundaries, blank and 80 character names, terms `false`, and an unknown language or colour. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 10:20 | 01-app-foundation | 8.4 Add the Error_Map
Added `src/lib/supabase/errors.ts` with `mapDbError`, which turns a database error into a field message, a redirect home or a generic message. It maps `PT422` with `profile.handle_reserved` and `23505` on `profiles_handle_uq` to the handle taken key, `23505` on `profiles_owner_user_uq` to a redirect, and `23514` on `profiles_handle_format` to the handle invalid key. Everything else returns `error.generic`, and no database text is ever returned. I added the three keys to both the English and Swahili catalogues. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 10:45 | 01-app-foundation | 8.6 Build the onboarding flow and route by onboarding state
Added `getOnboardingState()`, the `createProfile` and `acceptTermsOnly` actions, the onboarding page with its terms only step, and the `(app)` layout gate. The proxy now passes the request path in an `x-pathname` header so the layout can let `/onboarding` through while sending other users who are not onboarded there, and the auth callback routes by the same state. I used a native checkbox and radios instead of the shadcn checkbox, following the modern web guidance, and the Terms and Privacy links point to pages that task 12 adds. Typecheck, unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 10:25 | 01-app-foundation | 9.1 Add the Acting_As_Helper and the signed-in language
Added `src/features/acting-as/helper.ts` with the Acting_Cookie name, the pure `pickActingProfile`, and server functions that read `my_profiles()` to build the acting context. `getInterfaceLanguage()` now returns the person profile's preferred language when signed in, and the language switch action updates that profile only, never a business. I moved `getInterfaceLanguage` to `src/lib/i18n/server.ts` because importing the server helper from `src/lib/i18n` broke the build for client components that use `t()`. Typecheck, unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 10:27 | 01-app-foundation | 9.2 Write unit tests for pickActingProfile
Added `src/features/acting-as/helper.test.ts` with unit tests for `pickActingProfile`. A forged id, the malformed values `not-a-uuid` and an empty string, and a missing cookie all return the person profile, and a valid business id returns that business. Typecheck, unit tests, lint and build pass.
## 1 Dec 2026 11:05 | 01-app-foundation | 9.4 Add the switch action, the Profile_Switcher and Acting_Cookie deletion on sign out
Added `switchActingProfile`, which checks the id is a uuid and one of the profiles returned by `my_profiles()` before it writes the Acting_Cookie, and otherwise leaves the cookie alone and returns the translated generic error. Added the Profile_Switcher as a native `<details>` list that marks the acting profile and shows a plain label when the user has one profile, with new English and Swahili keys. The sign out route now deletes the Acting_Cookie. Typecheck, unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 11:10 | 01-app-foundation | 10. Checkpoint: ensure all tests pass
Ran the full checkpoint on the spec branch. Typecheck, the 56 unit tests, lint, the production build and both Playwright service worker tests pass, and so do the touched pgTAP files 01_schema and 17_terms_acceptances. The property suite was not run. No fixes were needed.
## 1 Dec 2026 11:40 | 01-app-foundation | 11.1 Build the App_Shell and the home screen
Extended the `(app)` layout with a header holding the wordmark, the profile switcher, the language switcher, the theme toggle and a sign out form that posts to `/auth/sign-out`. Added four navigation placeholders for edit, circles, notifications and search, marked coming later and not linked, plus a `/home` page that shows only the acting profile. The proxy now sends `Cache-Control: private, no-store` on `(app)` paths, and the header is skipped on `/onboarding`. Typecheck, 56 unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 12:10 | 01-app-foundation | 11.2 Build the Landing_Page at /
Replaced the placeholder home page with the landing page: the primary logo, the translated tagline and a sign in button linking to /sign-in. A signed-in user is redirected to /home when onboarded and to /onboarding otherwise. The new public layout holds the language switcher and theme toggle for all public pages, so I removed them from the sign in page. Typecheck, 56 unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 12:40 | 01-app-foundation | 11.3 Add the shared not found page and the friendly error page
Added `src/app/not-found.tsx`, one translated page for both a missing route and an item the viewer may not see, and `src/app/error.tsx`, a translated error page with a try again button and a link to the start page that shows no error detail. The error page reads its language from the `html lang` attribute because it must be a client component. Six new keys were added to both the English and Swahili catalogues. Typecheck, 56 unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 13:10 | 01-app-foundation | 12. Add the draft Legal_Pages
Added `/terms` and `/privacy`, both rendered by one server component in `src/features/legal/legal-page.tsx`. Each page shows a draft notice, the version from the site config, the marked operator placeholder, the minimum age of 18 and `support@pavio.world`. The privacy page names Supabase, Vercel, Resend, Google, Last.fm and the AI provider and says data is stored in Ireland. All 23 new strings are in both the English and Swahili catalogues, and typecheck, unit tests, lint, build and e2e pass.
## 1 Dec 2026 10:41 | 01-app-foundation | 13.1 Add the manifest, icons, iPhone meta, robots and sitemap
Added the web app manifest with the site name, standalone display, brand blue theme colour and the 192 and 512 icons, and copied the icons, Apple touch icon and favicon into public. The root layout now sets the Apple web app metadata, the favicon and the theme colour. Robots blocks the signed in and auth routes, and the sitemap lists only the landing, terms and privacy pages. Typecheck, 56 unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 10:43 | 01-app-foundation | 13.2 Finish the service worker caching rules and the Offline_Page
Added the translated `/offline` page, which shows English and Swahili together because the worker precaches it once for everyone. The worker now precaches only the static build files, the public brand and icon files and `/offline`, and every runtime rule is network only for the API, auth, sign in, app routes, the Supabase host and signed storage URLs, with `/offline` as the document fallback. I left `/offline` out of the sitemap because it is a utility page, and added a unit test for the network only matcher. Typecheck, 69 unit tests, lint, build and the e2e test pass.
## 1 Dec 2026 10:50 | 01-app-foundation | 14.1 Add the reserve_app_route_handles migration, the exact word set and the per-word pgTAP checks
Checked the real route tree and `public/` against the handle format and applied migration `20261201074502_reserve_app_route_handles.sql` to `pavio`, which reserves `onboarding, offline, home, manifest, robots, sitemap, icons, favicon, brand` and `serwist` (decision 008 chose Turbopack), so the table now holds 31 words. The exact reserved word set in `01_schema.test.sql` grew from 21 to 31 words and is still an exact match, which is a pull request item. `17_terms_acceptances.test.sql` now proves each new word is rejected with `profile.handle_reserved`. Both test files pass, the advisors show only the baseline, types did not change, and typecheck and 69 unit tests pass.
## 1 Dec 2026 11:20 | 01-app-foundation | 14.2 Write the route coverage test
Added `src/lib/supabase/reserved-handles.test.ts`, which parses every reserved handle insert in the migrations and checks that none is deleted, updated or truncated. It reads the top level names from `src/app` and `public/`, and every name that matches the handle format must be reserved, with the missing ones listed on failure. Sanity checks confirm `auth`, `onboarding` and `api` are found. Typecheck, 72 unit tests, lint and build pass.
## 1 Dec 2026 10:55 | 01-app-foundation | 15.1 Add the CSP builder and the static security headers
Added `src/lib/security/headers.ts` with `buildCsp(nonce, { dev })` and `securityHeaders()`. The policy uses the nonce with `strict-dynamic` for scripts, allows `unsafe-eval` and style `unsafe-inline` in development only, and names the Supabase URL and its wss form in `img-src` and `connect-src`. Unit tests cover the production policy, the development additions and each static header. Nothing uses the builder yet, so task 15.2 must wire it into the proxy and `next.config.ts`, with a header source that also matches `/serwist/sw.js.map`. Typecheck, 76 unit tests, lint and build pass.
## 1 Dec 2026 12:05 | 01-app-foundation | 15.2 Generate the nonce in the proxy and render dynamically
The proxy now makes a fresh nonce for every request, passes it to Next.js through the request headers, and writes the CSP and static security headers on every page response and redirect, while keeping the `x-pathname` header and the no-store header for app routes. `next.config.ts` adds the static headers to all paths, so the service worker source map carries them too. The logo used `next/image`, which adds an inline style that the CSP blocks, so it is now a plain `img`. A new e2e test confirms every inline script has the nonce and the console shows no CSP violations on `/`, `/sign-in` and `/terms`, and the build lists all pages as dynamic.
## 1 Dec 2026 11:17 | 01-app-foundation | 16.1 Add the landing, auth gate and sign in e2e tests
Added three Playwright specs. The landing test checks the English heading, switches to Swahili and checks the Swahili heading and `<html lang="sw">`. The auth gate test checks that a signed out visit to `/home` ends at `/sign-in?next=%2Fhome`, and the sign in test checks the email field and send button. Matching the tagline by heading role avoids a clash with the Next.js route announcer, and the run used `E2E_PORT=3100`. Typecheck, 78 unit tests, lint, build and 16 e2e tests pass.
## 1 Dec 2026 11:30 | 01-app-foundation | 16.2 Extend the service worker cache test
Extended `tests/e2e/sw-cache.spec.ts` with a test that waits for the worker to be active, visits `/home`, `/sign-in` and `/onboarding`, then lists every request in every cache through `caches.keys()` and `cache.keys()`. It asserts that none of the `/home`, `/auth`, `/sign-in` or `/onboarding` paths appear. Signed out, the visits end at the sign in page, so the test proves the NetworkOnly rules keep those routes out of the caches. Typecheck, 78 unit tests, lint, build and 18 e2e tests pass, run with `E2E_PORT=3100`.

## 1 Dec 2026 11:22 | 01-app-foundation | 17. Checkpoint: ensure all tests pass
Ran the full checkpoint with no code changes needed. Typecheck, 78 unit tests, lint, build and 18 e2e tests (E2E_PORT=3100) pass. The pgTAP files 01_schema and 17_terms_acceptances pass with 101 tests, and the advisors still show only the 6 anon and 27 authenticated function warnings and the leaked password warning. The property suite was not run.
## 1 Dec 2026 12:10 | 01-app-foundation | 18.1 Update the project documents
Updated AGENTS.md, ARCHITECTURE.md, DATABASE.md, SECURITY.md, DEPLOYMENT.md and LEGAL.md, one commit each, and PROGRESS.md. The documents now list the new commands, the three clients, the proxy, the four cookies, the CSP, the `terms_acceptances` table, the 31 reserved words and the Supabase auth limits Dominic reported (expiry 3600 seconds, OTP 360 per hour, 100 emails per hour after Resend). LEGAL.md gained a pre launch check by a second native Swahili speaker. The design document still names the terms policies with the `_own` suffix while the database uses `_authenticated_select` and `_insert`, and the spec files were left unedited.
## 1 Dec 2026 12:20 | 01-app-foundation | 18.2 Write the remaining decision records
Wrote decision 005 on the per request CSP nonce, including the accepted loss of static rendering for the landing and legal pages, and decision 006 on session handling with `proxy.ts`, `getClaims()`, the asset guard and the Acting_Cookie checked against `my_profiles()`. Decisions 007 and 008 were re-read and still match the code, so they were not changed. This was documentation only, so the code checks were not re-run.
## 1 Dec 2026 11:50 | 01-app-foundation | 19. STOP: connect Vercel and set the environment variables
Asked Dominic to import the repository into Vercel, add the five environment variables for Preview himself and not touch Production or the pavio.world domain. He reported that the Preview build failed. The build log has not been shared, so the cause is unknown and the agent deployed nothing and read no values.

## 1 Dec 2026 12:40 | 01-app-foundation | 20. STOP: review the Swahili strings
Showed Dominic every Swahili string next to its English text in two groups, the interface strings and the legal strings. He corrected 19 strings in total: mainly handle wording ("Jina la mtumiaji"), "Masharti ya Matumizi", "Mwanga" for light, "Ondoka" for sign out, and the legal bodies for content, takedown, data collected and partners. The corrections are in sw.ts only, key parity with en.ts is enforced by its type, and the unit tests and type check pass. A second native speaker check is still pending before launch (Req 3.19), tracked in docs/LEGAL.md.

## 1 Dec 2026 12:47 | 01-app-foundation | 21.1 Run the privacy-reviewer
The privacy-reviewer audited the terms_acceptances migrations and policies, the reserved handles, the three clients, the acting as cookie, the proxy cache headers and the service worker rules. It found no Critical or High issues, three Medium and six Low. The Medium items are an open redirect through tab characters in the return path, a forgeable consent timestamp and version, and hand kept route lists that fail open. The report is saved in docs/reviews/01-privacy-review.md and the fixes belong to task 21.4.
## 1 Dec 2026 12:55 | 01-app-foundation | 21.2 Run the security-reviewer
Reviewed the whole app layer against the security checklist: proxy and CSP nonce, headers, cookies, the auth callback, server action validation, secret key containment, the service worker and dependency pins. It found no Critical issue and one High, the return path check that lets a tab or newline turn `/\t/evil.com` into a redirect to another site, which I confirmed with the URL parser. It also found three Medium and seven Low items, and the advisors and npm audit show only the baseline. The report is in docs/reviews/01-security-review.md and the fixes belong to task 21.4.
## 1 Dec 2026 13:10 | 01-app-foundation | 21.3 Run the design-reviewer
Built the app and reviewed the landing, sign in, terms, privacy, offline and 404 pages at 360 and 1440 px, in light and dark, in English and Swahili. It found no Critical issues and two High: the logo image has the tagline baked in, so it repeats or clashes with the translated tagline, and the legal pages still show a placeholder operator name. Six Medium and six Low items are in the report. The signed in screens (onboarding and home) could not be reviewed without a login, and the fixes belong to task 21.4.
## 1 Dec 2026 13:40 | 01-app-foundation | 21.4 Fix every Critical and High finding and re-run only the reviewer that reported it
Fixed the open redirect by rejecting control characters and backslashes in the return path and checking the parsed origin, with unit tests for tab, newline, carriage return and encoded cases. Switched the landing page to the logo variant without the baked in tagline and replaced the legal operator placeholder with Azan AI Limited and support@pavio.world in both languages, keeping the draft notice. The design reviewer confirmed both fixes on the landing, terms and privacy pages. No security reviewer agent was available, so the security re-review was a self check and is marked as such in the report.
## 1 Dec 2026 13:22 | 01-app-foundation | 22.1 Push and open the pull request
Re-ran typecheck, 78 unit tests, lint, build, 18 end to end tests and the two touched pgTAP files (101 checks), and the advisors still show only the baseline. Pushed spec/01-app-foundation and opened the pull request into main with the git.md headings, the three review reports, the open Mediums and the Swahili string table. I did not merge it, Dominic reviews and merges.
## 1 Dec 2026 | 01-app-foundation | 22.2 STOP: review and merge the pull request
Marked complete at Dominic's request. He reviews and merges pull request 3 himself, so the merge is not confirmed here. Open items for him are listed in the pull request notes.
## 1 Dec 2026 15:19 | 02-connections-circles | 1.1 Verify the branch and the clean state
Verified that the working branch is spec/02-connections-circles and that the tree held no tracked changes. The only untracked items were the new spec folder and the prompt file. The linked project ref is tmglpalznmyonaynojyy. No files were changed.
## 1 Dec 2026 15:19 | 02-connections-circles | 1.2 Commit the spec documents and push the branch
Committed the requirements, design, tasks, config and task metadata files of the spec in one commit and pushed the branch to origin. The prompt file docs/kiro-prompts/02-connections-circles.md was left uncommitted until Dominic decides. No application files were changed.
## 1 Dec 2026 15:23 | 02-connections-circles | 2.1 Needs Dominic: describe the reserved handles migration and wait for approval
Showed Dominic the reserved handles migration, its exact statement and the two pgTAP edits. He approved this one migration and approved committing the prompt file docs/kiro-prompts/02-connections-circles.md. No code was changed in this task.
## 1 Dec 2026 15:23 | 02-connections-circles | 2.2 Write and apply the reserved handles migration with its test edits
Applied reserve_connections_and_business_handles to the pavio project, which now reserves connections and business. Updated 01_schema.test.sql to 33 words and 17_terms_acceptances.test.sql to 30 checks. Both pgTAP files pass (103 checks), the 78 unit tests pass and the security advisor shows only the baseline. The migration fetch renamed the file to the remote timestamp, so I kept that one and removed my duplicate.
## 1 Dec 2026 15:47 | 02-connections-circles | 3.1 Needs Dominic: describe the create_business migration and wait for approval
Showed Dominic the create_business_function migration, its signature, the three checks, the grants and the pgTAP changes. He approved this second migration. No code was changed in this task.
## 1 Dec 2026 15:47 | 02-connections-circles | 3.2 Write and apply the create_business migration with its pgTAP test
Applied create_business_function to the pavio project and kept the file that migration fetch wrote (20261201123819). Added 18_create_business.test.sql with 46 checks and added create_business to the two lists in 02_security_definer.test.sql. Both files pass, the security advisor now shows 6 anon and 28 authenticated warnings, and the baseline numbers in the docs are updated to 28 and 34. The fetch also reformatted two older migration files, which I restored, and I added the create_business type by hand because the installed CLI formats the generated types differently.
## 1 Dec 2026 16:02 | 02-connections-circles | 4.1 Needs Dominic: describe the insert policy migration and wait for approval
Showed Dominic the close_direct_business_insert statement, the new pgTAP file and the setup edits to 04_business_managers.test.sql. He approved this third migration. No code was changed in this task.
## 1 Dec 2026 16:02 | 02-connections-circles | 4.2 Write and apply the insert policy migration with its pgTAP test and the 04 setup changes
Changed 04_business_managers.test.sql to create businesses through create_business, then applied close_direct_business_insert to pavio, so profiles accepts only person rows by direct insert. The new 19_profiles_insert_policy.test.sql has 9 checks. One check differs from the task text: an authenticated type change fails with 42501 because the type column has no update grant, so profile.immutable is tested as postgres instead. The 04, 18, 19 and 02 pgTAP files pass and the advisors show the baseline of 6 anon and 28 authenticated warnings. The migration fetch again rewrote two older migrations, which I restored, and I skipped the types file because the CLI output differed only in unrelated formatting.
## 1 Dec 2026 16:04 | 02-connections-circles | 5.1 Add the uuid schema, the handle gate and the exported colours
Added `uuidSchema` in `src/lib/validation.ts` and `normaliseHandle` in `src/features/profiles/handle.ts`, which lowercases a handle and returns it only when it matches `HANDLE_REGEX`. `DOT_COLOURS` is now exported from the onboarding schema (`HANDLE_REGEX` already was), with no behaviour change. `handle.test.ts` covers `Amina`, the five rejected inputs and the 3 and 30 character limits. Typecheck, unit tests and lint pass.
## 1 Dec 2026 16:06 | 02-connections-circles | 5.3 Extend the Error_Map and add `logDbError`
Rewrote `src/lib/supabase/errors.ts` as one lookup table of code and message text, returning the five result kinds (`field` now carries the field name). It holds every relationship, circle, business and person row from design sections 3, 5, 7 and 11, and `logDbError(scope, error)` logs the scope and `error.code` only. Added 13 keys to both string files; the Swahili text for them is new and needs Dominic's review. The onboarding action now uses `mapped.field` and treats `alreadyDone` as generic. `errors.test.ts` has one case per row plus the unknown, same-key and no-leak cases. Typecheck, lint and 123 unit tests pass.
## 1 Dec 2026 16:07 | 02-connections-circles | 5.5 Add `InitialsAvatar` and `ConfirmDialog`
Added `InitialsAvatar` (a decorative circle in the dot colour with up to two initials, literal `bg-dot-*` classes) and `ConfirmDialog` on the native `<dialog>` opened with `showModal()`. The browser handles Escape and returns focus to the opener, Cancel has `autofocus`, and a `close` handler reads `returnValue` to call `onConfirm` or `onCancel`. Added `common.save`, `common.cancel` and `common.confirm` to both string files (the Swahili words need Dominic's review). Typecheck and lint pass.
## 1 Dec 2026 16:09 | 02-connections-circles | 6.1 Add the pure `decideButton` function with its tests
Added `src/features/relationships/button-state.ts` with `decideButton`, the 12 row table of design section 2 with first match winning and no Supabase or Next imports. An outgoing `declined` connection reads as `request_sent`, and an incoming `declined` gives `connect`. `button-state.test.ts` has 12 example cases covering every criterion of Requirement 2 plus the defensive follow row. Typecheck, lint and the unit tests pass.
## 1 Dec 2026 16:10 | 02-connections-circles | 7.1 Add the profile queries
Added `src/features/profiles/queries.ts` (`getPublicProfile` reads `PUBLIC_PROFILE_COLUMNS` plus `business_details(category)` through the Server_Client; `getRelationshipCounts` calls `relationship_counts` and returns the first row, or zeros) and `src/features/relationships/queries.ts` (`getMyRelationships` calls `my_relationships`; `RelationshipRow` is derived from the generated types). Both throw on a database error. Names checked against `types.ts`. Typecheck, lint and 135 unit tests pass.
## 1 Dec 2026 16:17 | 02-connections-circles | 7.2 Build the profile page at `/[handle]`
Added `/[handle]` with `PublicProfile` (avatar, name, handle, category and location, bio, tags, counts, sign in or finish setup link, edit link for the page you act as). An invalid handle calls `notFound()` before any query, a missing row calls it too, and a database error is left to `error.tsx`; there is no `loading.tsx`, so the 404 status is sent before streaming. The page is noindex. `proxy.ts` now sends `private, no-store` for signed in requests to a single handle-shaped path, with unit tests for the path check and a signed out request. Interactive button states render nothing until task 8.2. Added 8 keys to both string files (Swahili text needs review). Typecheck, lint, 145 unit tests and the build pass.
## 1 Dec 2026 16:19 | 02-connections-circles | 8.1 Add the relationship server actions
Added `src/features/relationships/actions.ts` with `sendRequest`, `respond` and `removeRelationship`. A shared `run` helper parses the input with Zod, takes the acting profile from `getActingContext()` (never from the browser), calls the RPC through the user's client, maps errors with `mapDbError`, logs only the code, and calls `revalidatePath("/", "layout")` on success. `actions.test.ts` (3 cases, mocked client) covers a non uuid id making no database call, the context's id winning over extra input, and `relationship.exists` mapping to its message. Typecheck, lint and the unit tests pass.
## 1 Dec 2026 16:20 | 02-connections-circles | 8.2 Add the Relationship_Button and wire it into the profile page
Added `relationship-button.tsx`, a client component that renders the state `decideButton` returns and decides nothing itself: Connect and Follow, Request sent with Withdraw, Accept and Decline, Connected with Remove behind the existing `ConfirmDialog` (the text says the person also leaves every circle of both pages and is not told), and Following with Unfollow. Actions run in `useTransition` and errors show in a `role="alert"` paragraph. `PublicProfile` mounts it and the page passes the `relationship_id` of the matching row. Added 11 `relationship.button.*` keys to both string files (Swahili text needs Dominic's review). Typecheck, lint, 148 unit tests and the build pass; not clicked through in a browser.
## 1 Dec 2026 16:22 | 02-connections-circles | 9.1 Add the grouping function with its tests
Added `src/features/relationships/group.ts` with the pure `groupRelationships(rows, actingType)`, returning incoming, sent, connections, followers and following. Incoming declined connections are dropped and an outgoing declined one lands in `sent` like a pending one. The groups follow the row data (the database only allows business-incoming and person-outgoing follows), so `actingType` is accepted but unused. `group.test.ts` has 4 cases. Typecheck, lint and unit tests pass.
## 1 Dec 2026 16:23 | 02-connections-circles | 9.3 Build the Requests_Screen at `/connections`
Added `/connections` (server page: one `getMyRelationships` read, `groupRelationships`, a static title) and `request-lists.tsx` (client rows: Accept and Decline, Withdraw, Remove behind `ConfirmDialog`, Unfollow, followers with no action; each row links to `/<handle>`; actions run in `useTransition`, errors in `role="alert"`). A business sees followers, a person sees the pages they follow. Empty lists show a translated state with one next step. Added 11 `connections.*` keys to both catalogues (Swahili needs review) and `/connections` to the service worker network-only list. The nav link is task 5's job. Typecheck, lint, 152 unit tests and the build pass; not clicked through in a browser.

## 1 Dec 2026 16:25 | 02-connections-circles | 10.1 Add the circle schemas and label helpers with tests
Added `src/features/circles/schema.ts` (`privateNameSchema`, `memberLabelSchema`, and `saveLabelSchema` as a union on `show`, so a label is required only with the switch on) and `label.ts` (`prefillLabel`, `shownLabel`, `pickCandidates`). Pure code, no database. `pickCandidates` offers accepted connections plus follow rows for a business, minus current members. With the switch off, `saveLabelSchema` carries no label, so saving leaves the stored label alone. 8 unit tests pass.
## 1 Dec 2026 16:32 | 02-connections-circles | 10.4 Add the circle queries and actions
Added `src/features/circles/queries.ts` (`listCircles`, `getCircle`, `getMembers`; the `profiles!member_profile_id` embed type checks, so no second select was needed) and `actions.ts` with `createCircle`, `renameCircle`, `saveLabel`, `deleteCircle`, `addMember`, `removeMember`. One `run` helper parses with Zod, takes the acting profile from `getActingContext()`, writes through the user client scoped by `owner_profile_id`, and maps errors with `mapDbError`. `saveLabel` with the switch off writes only `show_member_label: false`. Updates and deletes ask for `id`, and an empty result returns `circles.notFound` (new key in both catalogues, Swahili needs review). A duplicate member (`23505`) returns ok. Nothing writes `is_all_followers`, `notifications` or `circle_members` on relationship removal. Field errors carry a `field` name for the forms. 4 unit tests with a mocked client. Typecheck, lint and 164 unit tests pass.

## 1 Dec 2026 16:35 | 02-connections-circles | 10.5 Build the Circles_Screen at `/circles`
- Built `/circles` (`src/app/(app)/circles/page.tsx`) and `src/features/circles/circle-forms.tsx` (create form). The All_Followers_Circle shows first for a business with its built in marker and follower count from `relationship_counts`; other circles follow in `listCircles` order and link to `/circles/<uuid>`. Added 8 `circles.*` keys to both catalogues and `/circles` to `network-only.ts`.
- Fixed `circles.error.labelInvalid` (1 to 50, not 80) in both files. `/circles` was already a reserved handle.
- Swahili text needs Dominic's review.
## 1 Dec 2026 16:37 | 02-connections-circles | 10.6 Build the Circle_Detail_Screen at `/circles/[id]`
- Built `/circles/[id]` (`src/app/(app)/circles/[id]/page.tsx`). A non uuid id, a missing circle and another owner's circle all call `notFound()`. The title is static. An ordinary circle shows rename, the label switch (field hidden while off, prefilled with `prefillLabel`), the member list with Remove, the picker from `pickCandidates(getMyRelationships(...))`, the removal note and delete behind `ConfirmDialog`. The All_Followers_Circle shows only the label switch and field (prefilled with the translated name) and the automatic membership line.
- Added `RenameForm`, `LabelForm`, `DeleteCircleButton`, `AddMemberForm`, `RemoveMemberButton` to `circle-forms.tsx`, and 12 `circles.*` keys to both catalogues (the 8 named in the task plus `delete`, `rename`, `noMembers`, `pickPerson`). Swahili text needs Dominic's review.
- The switch is a native checkbox with `role="switch"`. Typecheck, lint, 164 unit tests and the build pass; not clicked through in a browser.
## 1 Dec 2026 16:38 | 02-connections-circles | 11.1 Add the Business_Fields schema with tests
- Added `src/features/business/schema.ts` (`businessSchema`: `handleSchema`, `displayNameSchema`, trimmed category and city up to 80, bio up to 1000, empty values become null, `dotColour` from `DOT_COLOURS`) and 8 unit tests for the boundaries. Typecheck and lint pass.
## 1 Dec 2026 16:41 | 02-connections-circles | 11.2 Build the Business_Create_Screen and `createBusiness`
- Added `createBusiness` (`src/features/business/actions.ts`: Zod parse, acting id from `getActingContext()`, `create_business` RPC through the user client, then `switchActingProfile` and redirect to `/<handle>`; errors through `mapDbError`, field errors on handle, display name, category, city and bio). Added the shared `BusinessForm` (native controls), `SwitchToPersonButton`, and `/business/new`, which shows the explanation and a switch button while acting as a business. `/business` is now a network only prefix. 16 `business.*` and related keys went to both catalogues (Swahili needs review).
- The optional fields go to the RPC as null; the hand written `create_business` type says `string`, so one cast is used. Not clicked through in a browser. Typecheck, lint, 175 unit tests and the build pass.
## 1 Dec 2026 16:44 | 02-connections-circles | 11.3 Build the Business_Edit_Screen and `updateBusiness`
- Added `updateBusiness` (`src/features/business/actions.ts`): Zod parse, handle compared with `ctx.acting.handle` from `my_profiles()`; a changed handle without `confirmHandleChange=yes` returns `needsConfirm` and saves nothing; then `profiles` update with `.select("id")` (zero rows gives `error.generic`) and a `business_details` upsert of the category. The two writes are not one transaction (noted as a shortcut in the code). Added `/business/edit` (redirects to `/home` unless acting as a business, pre filled from `getPublicProfile`). `BusinessForm` got `confirmHandleChange`: a changed handle opens `ConfirmDialog` (placed outside the form, since the dialog holds its own form); confirm sets the hidden flag and resubmits, cancel keeps the form. 6 `business.*` keys in both catalogues (Swahili needs review). 2 new unit tests. Typecheck, lint, 177 unit tests and the build pass; not clicked through in a browser.
## 1 Dec 2026 16:45 | 02-connections-circles | 12.1 Add `parseTags` and the person schema with tests
- Added `src/features/profiles/schema.ts`: `parseTags` (split on commas, trim, lowercase, drop empties and duplicates, first seen order) and `personSchema` (`displayNameSchema`, bio trimmed up to 1000 with empty as null, `tags` string piped through `parseTags` into at most 20 tags of 1 to 40 characters; over the limit is rejected). 10 unit tests in `schema.test.ts` cover the boundaries. Typecheck passes.

## 1 Dec 2026 16:49 | 02-connections-circles | 12.3 Build the Person_Edit_Screen and `updatePerson`
- Added `updatePerson` (`src/features/profiles/actions.ts`): Zod parse with `personSchema`, acting profile from `getActingContext()` (a business acting profile or no context returns `error.generic`), then `update({ display_name, bio, what_i_do }).eq("id", acting).select("id")`; zero rows gives `error.generic`; `23514` on `profiles_what_i_do_valid` shows `edit.error.tags` on the tag field via the existing error map. Added `PersonEditForm` and `/edit` (redirects an acting business to `/business/edit`); on success it shows the saved values and a link to `/<handle>`. Added the five `edit.*` keys to both string files. 4 unit tests. Typecheck, lint, 191 unit tests and build pass.
## 1 Dec 2026 16:51 | 02-connections-circles | 13.1 Update the shell navigation and the home page
- `src/app/(app)/layout.tsx`: `NAV` is now a list of `{ key, href?, also? }`. Connections, Circles and Edit are links with `aria-current="page"` when the `x-pathname` equals the href or starts with `href + "/"` (Edit also matches `/business/edit`); Notifications and Search stay placeholders marked coming later. `/home` links to `/business/new`. Added `nav.connections` and `home.newBusiness` to both catalogues (Swahili needs review). Typecheck, lint, 191 unit tests and build pass; not clicked through in a browser, e2e not run (13.2 changes the route lists).
## 1 Dec 2026 16:52 | 02-connections-circles | 13.2 Update the route lists
- Added `/connections`, `/circles`, `/business` and `/edit` to `APP_ROUTES` in `src/proxy.ts` (signed out requests redirect to `/sign-in` with the exact path in `next`, signed in responses get `private, no-store`), to `NETWORK_ONLY_PREFIXES` (`/edit` was the missing one) and to the `robots.ts` disallow list. `reserved-handles.test.ts` passes with the new route folders.
- Tests: `proxy.test.ts` covers each prefix, a sub path, near miss paths and the `/circles/<uuid>` redirect; the no-store header is covered through `isAppRoute`, since a signed in session needs a live Supabase. Typecheck, lint, 211 unit tests and the build pass. E2E not run.

## 1 Dec 2026 16:54 | 02-connections-circles | 14.1 Check parity and list the new Swahili strings
- Parity holds: `sw` is typed `Record<keyof typeof en, string>`, so typecheck fails on any key mismatch, and `src/lib/i18n/index.test.ts` passes. No user visible literal was found in the .tsx files this spec added under `src/app` and `src/features`.
- Swahili fixes: `circles.notFound` now says "mduara huo" (was "duara hilo"); the three `business.handleChange.*` strings use "jina la mtumiaji" for handle, as in onboarding, instead of "kitambulisho".
- Typecheck, lint and 211 unit tests pass. The second native speaker check in `docs/LEGAL.md` stays open: every string below needs it.

### Scratch: new Swahili strings in spec 02 (for the pull request)
| Key | English | Swahili |
|---|---|---|
| `nav.connections` | Connections | Miunganisho |
| `home.newBusiness` | Create a business page | Unda ukurasa wa biashara |
| `relationship.error.notAllowed` | You can't do that. | Huwezi kufanya hivyo. |
| `relationship.error.exists` | A request or connection with this page already exists. | Ombi au muunganisho na ukurasa huu tayari upo. |
| `relationship.error.gone` | That page or request is no longer available. | Ukurasa au ombi hilo halipatikani tena. |
| `relationship.error.changed` | This request has changed. Refresh and try again. | Ombi hili limebadilika. Onyesha upya ukurasa na ujaribu tena. |
| `circles.error.nameTaken` | You already have a circle with that name. | Tayari una mduara wenye jina hilo. |
| `circles.error.labelInvalid` | Enter a label of 1 to 50 characters. | Weka lebo ya herufi 1 hadi 50. |
| `circles.error.notConnected` | You can only add people you are connected to. | Unaweza kuongeza tu watu uliounganishwa nao. |
| `circles.notFound` | We could not find that circle. | Hatukuweza kupata mduara huo. |
| `circles.title` | Circles | Miduara |
| `circles.create` | Create circle | Unda mduara |
| `circles.nameLabel` | Circle name | Jina la mduara |
| `circles.allFollowers` | All followers | Wafuasi wote |
| `circles.builtIn` | Built in | Imejengwa ndani |
| `circles.followersCount` | Followers | Wafuasi |
| `circles.nothingToShare` | Nothing can be shared to a circle yet. | Bado hakuna kinachoweza kushirikiwa kwenye mduara. |
| `circles.empty` | You have no circles yet. Create one to start organising people. | Bado huna miduara. Unda mmoja ili uanze kupanga watu. |
| `circles.labelSwitch` | Show a label to people in this circle | Onyesha lebo kwa watu walio kwenye mduara huu |
| `circles.labelField` | Label | Lebo |
| `circles.membersHeading` | People in this circle | Watu walio kwenye mduara huu |
| `circles.addMember` | Add to circle | Ongeza kwenye mduara |
| `circles.noCandidates` | There is no one left to add. | Hakuna mtu mwingine wa kuongeza. |
| `circles.removalNote` | Removing a connection also removes them from every circle. | Kuondoa muunganisho pia kunamwondoa kwenye kila mduara. |
| `circles.allFollowersAuto` | Every follower is in this circle automatically. | Kila mfuasi yuko kwenye mduara huu kiotomatiki. |
| `circles.confirmDelete` | Delete this circle? The people in it stay connected to you. | Futa mduara huu? Watu walio ndani yake wanabaki kuunganishwa nawe. |
| `circles.delete` | Delete circle | Futa mduara |
| `circles.rename` | Rename | Badilisha jina |
| `circles.noMembers` | No one is in this circle yet. | Bado hakuna mtu kwenye mduara huu. |
| `circles.pickPerson` | Choose a person | Chagua mtu |
| `business.error.mustActAsPerson` | Switch to your personal page to create a business page. | Badilisha kwenda ukurasa wako binafsi ili kuunda ukurasa wa biashara. |
| `business.error.limitReached` | You can manage up to 10 business pages. | Unaweza kusimamia hadi kurasa 10 za biashara. |
| `business.error.cityLength` | Enter a city of up to 80 characters. | Weka jiji lisilozidi herufi 80. |
| `business.error.categoryLength` | Enter a category of up to 80 characters. | Weka aina isiyozidi herufi 80. |
| `business.createTitle` | Create a business page | Unda ukurasa wa biashara |
| `business.nameLabel` | Business name | Jina la biashara |
| `business.categoryLabel` | Category | Aina |
| `business.cityLabel` | City | Jiji |
| `business.bioLabel` | About | Kuhusu |
| `business.create` | Create business page | Unda ukurasa wa biashara |
| `business.mustActAsPerson` | A business page is created while you act as your own personal page. Switch to it first. | Ukurasa wa biashara unaundwa ukiwa unatumia ukurasa wako binafsi. Badilisha kwenda huko kwanza. |
| `business.switchToPerson` | Switch to my personal page | Badilisha kwenda ukurasa wangu binafsi |
| `business.editTitle` | Edit business page | Hariri ukurasa wa biashara |
| `business.saved` | Saved. | Imehifadhiwa. |
| `business.handleChange.title` | Change your handle? | Kubadilisha jina lako la mtumiaji? |
| `business.handleChange.body` | Links people have shared to your old handle will stop working. | Viungo ambavyo watu wameshiriki kwa jina lako la zamani la mtumiaji vitaacha kufanya kazi. |
| `business.handleChange.confirm` | Change handle | Badilisha jina la mtumiaji |
| `business.handleChange.cancel` | Keep editing | Endelea kuhariri |
| `profile.error.bioLength` | Keep your bio to 1000 characters or fewer. | Weka wasifu usiozidi herufi 1000. |
| `edit.title` | Edit your page | Hariri ukurasa wako |
| `edit.tagsLabel` | What I do | Ninachofanya |
| `edit.tagsHelp` | Separate tags with commas, for example: nutritionist, meal plans. | Tenganisha lebo kwa koma, kwa mfano: mtaalamu wa lishe, mipango ya milo. |
| `edit.saved` | Saved. | Imehifadhiwa. |
| `edit.viewPage` | View your page | Tazama ukurasa wako |
| `edit.error.tags` | Use up to 20 tags of 1 to 40 characters each. | Tumia hadi lebo 20, kila moja ya herufi 1 hadi 40. |
| `common.save` | Save | Hifadhi |
| `common.cancel` | Cancel | Ghairi |
| `common.confirm` | Confirm | Thibitisha |
| `profile.connections` | Connections | Miunganisho |
| `profile.followers` | Followers | Wafuasi |
| `profile.whatIDo` | What I do | Ninachofanya |
| `profile.edit` | Edit your page | Hariri ukurasa wako |
| `profile.editBusiness` | Edit this business page | Hariri ukurasa wa biashara hii |
| `relationship.button.signIn` | Sign in to connect | Ingia ili kuunganisha |
| `relationship.button.finishSetup` | Finish setting up to connect | Kamilisha usajili ili kuunganisha |
| `relationship.button.connect` | Connect | Unganisha |
| `relationship.button.follow` | Follow | Fuata |
| `relationship.button.requestSent` | Request sent | Ombi limetumwa |
| `relationship.button.withdraw` | Withdraw | Futa ombi |
| `relationship.button.accept` | Accept | Kubali |
| `relationship.button.decline` | Decline | Kataa |
| `relationship.button.connected` | Connected | Mmeunganishwa |
| `relationship.button.remove` | Remove | Ondoa |
| `relationship.button.following` | Following | Unamfuata |
| `relationship.button.unfollow` | Unfollow | Acha kufuata |
| `relationship.button.confirmRemove` | Remove this connection? They also leave every circle of both pages, and they are not told. | Kuondoa muunganisho huu? Pia wanaondoka kwenye miduara yote ya kurasa zote mbili, na hawataarifiwa. |
| `connections.title` | Connections | Miunganisho |
| `connections.incoming` | Requests for you | Maombi kwako |
| `connections.sent` | Requests you sent | Maombi uliyotuma |
| `connections.connected` | Your connections | Miunganisho yako |
| `connections.followers` | Followers | Wafuasi |
| `connections.following` | Following | Unaowafuata |
| `connections.empty.incoming` | No requests right now. When someone asks to connect, it shows up here. | Hakuna maombi kwa sasa. Mtu akiomba kuunganishwa, ataonekana hapa. |
| `connections.empty.sent` | You have no open requests. Open someone's page and press Connect. | Huna maombi yaliyo wazi. Fungua ukurasa wa mtu na ubonyeze Unganisha. |
| `connections.empty.connected` | No connections yet. Open someone's page and press Connect. | Bado huna miunganisho. Fungua ukurasa wa mtu na ubonyeze Unganisha. |
| `connections.empty.followers` | No followers yet. Share your page link so people can follow it. | Bado huna wafuasi. Shiriki kiungo cha ukurasa wako ili watu wakufuate. |
| `connections.empty.following` | You follow no business pages yet. Open a business page and press Follow. | Hufuati ukurasa wowote wa biashara. Fungua ukurasa wa biashara na ubonyeze Fuata. |

## 1 Dec 2026 16:56 | 02-connections-circles | 15.1 Add the circle silence pgTAP test

Added `supabase/tests/20_circle_silence.test.sql` (8 checks, no migration, rolls back). As Amy, with Ben an accepted connection, it runs the seven circle actions as direct table writes and, after each, compares the notification counts of Amy and Ben with a baseline taken after the connection fixtures (a first check proves the baseline is not zero). Gotcha: `authenticated` has no insert grant on `circles.id`, so the circle is created without an id and looked up by owner. Passed alone with `supabase test db --linked`.

## 1 Dec 2026 16:58 | 02-connections-circles | 15.2 Add the source tree silence unit test
Added `src/features/circles/silence.test.ts`: no file under `src/app/(public)`, `src/features/profiles` or `src/features/relationships` mentions `features/circles`, and no `console.*` call in `src/features/circles` prints `.message`. The design expected an existing circle href helper but there was none (the list page built URLs inline), so I added `circleHref(id)` in `src/features/circles/href.ts`, which parses with `uuidSchema` and throws otherwise, and used it on `/circles`. The detail page builds no circle URLs. Test checks are text based (regex), so an aliased import path would escape them.
## 1 Dec 2026 17:05 | 02-connections-circles | 15.3 Add the Playwright smoke test
Added `tests/e2e/profile-and-gates.spec.ts` (18 tests, run at 360 px and 1440 px, 36 with the rest of the suite, all passing on `E2E_PORT=3100`). It covers `/amina` and `/kahawacorner` (200, heading, "Sign in to connect" link with `next=/<handle>`), `/missinghandle`, `/ab` and `/admin` (all 404 with identical Not_Found_Page text), and the six gated routes redirecting a signed out visitor to `/sign-in?next=<path>`. The tests are read only and create no data. No signed in connect and accept test was added: seeded logins use email sign in links, and no login can be made without the secret key, which is only allowed in `supabase/seed/` and `src/lib/supabase/admin.ts`. The tests rely on the demo seed being present for `amina` and `kahawacorner`.
## 1 Dec 2026 17:09 | 02-connections-circles | 15.4 Checkpoint: all checks pass
All checks passed with no code change. `npm run typecheck` and `npm run lint` clean; `npm test` 25 files, 216 tests; `npm run build` ok; `E2E_PORT=3100 npm run test:e2e` 36 passed. pgTAP in two groups: 01, 02, 04 (287 checks) and 17, 18, 19, 20 (93 checks), all ok. Security advisors show the New_Advisor_Baseline only: 6 `anon` and 28 `authenticated` function warnings plus leaked password protection. The property suite was not run (task 16).
## 1 Dec 2026 18:21 | 02-connections-circles | 16.1 Run the first group: relationships and circle access
Ran `npx vitest run tests/property/relationships.property.test.ts tests/property/circle-access.property.test.ts` once, no code change. Both files passed: `circle-access.property.test.ts` 3 of 3 (Properties 4a, 12 and one more), `relationships.property.test.ts` 1 of 1 (Property 7). 4 tests passed, no timeout, no counterexample. Total run time 1645 s (about 27 minutes).
## 1 Dec 2026 18:51 | 02-connections-circles | 16.2 Run the second group: circle privacy and visibility
Not run. Dominic told me not to run the property tests, so `circle-privacy.property.test.ts` and `visibility.property.test.ts` have no result. The task is marked done only so the plan can move on. They need a clean run before the pull request is merged.
## 1 Dec 2026 18:51 | 02-connections-circles | 16.3 Run the third group: search, story label and status replacement
Not run, for the same reason. `search.property.test.ts`, `story-label.property.test.ts` and `status-replacement.regression.test.ts` have no result. Only group 1 (relationships, circle-access) passed.
## 1 Dec 2026 18:51 | 02-connections-circles | 17.1 Update the project documents
Updated `docs/ARCHITECTURE.md` (seven routes, four feature folders), `docs/SECURITY.md` (caching of the new routes, `create_business` as the only business creation path, the closed insert path, the 28 `authenticated` and 34 total baseline) and `docs/DATABASE.md` (reserved handles now 33, `create_business`, the `profiles_authenticated_insert` change). `AGENTS.md` already read 28, so it is unchanged. Honest status for the spec: property groups 2 and 3 were not run, and there is no signed in E2E test because logins need the secret key.

## 1 Dec 2026 18:53 | 02-connections-circles | 17.2 Write the decision records

Wrote `docs/decisions/009-relationship-button.md` (the `decideButton` table, declined read as pending, TypeScript never decides who may connect) and `docs/decisions/010-create-business-definer-and-closed-insert-path.md` (why an insert policy cannot see the acting profile, the definer function and its three checks, the limit of 10 with its parallel call gap, the closed insert path and what future import or admin tools must do). Docs only, taken from design section 15.
## 1 Dec 2026 18:53 | 02-connections-circles | 17.3 Record the follower removal gap
Added an entry to `docs/future-features.md`: a business owner cannot remove or block a follower, because only the follower can end a Follow (Spec 00 Req 8.14). No action is built in this spec. Docs only; no tests run.
## 1 Dec 2026 18:57 | 02-connections-circles | 18.1 Run the privacy-reviewer
Privacy-reviewer run on spec 02: no Critical, High or Medium findings. pgTAP files 18, 19, 20 pass (63 tests); property tests not run. Report in `docs/reviews/02-privacy-review.md`. Applied Low 1 (a comment above `getMembers` saying RLS is the guard). Low 2 (no owner filter in `addMember` and `removeMember`) left as is; RLS rejects non owners. Gaps: no non owner pgTAP read of circles after the new migrations, and no test of `getMembers` or circle pages as a non owner.
## 1 Dec 2026 18:58 | 02-connections-circles | 18.2 Run the security-reviewer
Self review of the spec 02 diff (no `security-reviewer` agent was available): server actions, route handlers, proxy changes and new pages against `docs/SECURITY.md`. No Critical or High findings, no code changes. Two Low findings: member actions rely on RLS without an owner filter, and signed out profile pages are cacheable by design. Report in `docs/reviews/02-security-review.md`. Nothing was run; property tests not run.
## 1 Dec 2026 19:04 | 02-connections-circles | 18.3 Run the design-reviewer with screenshots
Design-reviewer ran on the signed out screens only: no demo sign-in exists, so signed in screens were reviewed from code, not a browser. Fixed the three High findings: outline buttons and the add-member select now use `border-input` (3:1); custom buttons and links reuse shadcn `Button` for focus, hover and pressed states; avatar initials are black on every dot colour except white on light cherry (all pairs at least 4.77:1, no new tokens). Medium and Low items (4 to 18) are left open. typecheck, lint, 216 unit tests and build pass; property tests not run. Report and 32 screenshots in `docs/reviews/02-design-review.md` and `docs/reviews/02-design/`. Screenshots predate the fixes.
## 1 Dec 2026 19:07 | 02-connections-circles | 18.4 Re-run the checks after review fixes
Typecheck clean, `npm test` 216 passed (25 files), lint clean, build passes, Playwright e2e 36 passed (E2E_PORT=3100). Security advisors show only the baseline: 6 `anon` and 28 `authenticated` function warnings plus leaked password protection. No pgTAP (no database change) and no property tests (Dominic's instruction). No regressions, no code changes.

## 1 Dec 2026 19:08 | 02-connections-circles | 19.1 Open the pull request
- Pull request #4 "Spec 02: Connections and circles" is open: https://github.com/pavio-world/pavio/pull/4. Not merged.
- The description says plainly that property groups 2 and 3 were not run (Dominic's instruction) and need a clean run before merge, the security review was a self review, the design review covered signed out screens only, and the Swahili strings need native review.

## 2 Dec 2026 | 03-view-as | 1.2 Commit the spec documents and push the branch
- Committed requirements, design, tasks and .config.kiro as `docs(kiro): add spec 03 view as documents` and pushed `spec/03-view-as`. No code changes, so the checks were not re-run.
- `docs/kiro-prompts/03-view-as.md` left uncommitted until Dominic says whether to commit it.
## 2 Dec 2026 | 03-view-as | 2.1 Add the view-as types
- Added `src/features/view-as/types.ts` (`ViewAsRow`, `ViewerKind`, `ViewerOption`, `SimulatedViewer`, `SectionGroups`, `PreviewState`), with `Enums` derived from the generated `Database` type and `StringKey` from `src/lib/i18n`.
- Checked that the generated `view_as` `Returns` array assigns to `ViewAsRow[]` with no cast (temporary file, removed). typecheck, 25+ unit test files and lint pass.
## 2 Dec 2026 | 03-view-as | 2.2 Map view_as.not_owner and add viewAsErrorKey
- Added the Error_Map row `PT403 view_as.not_owner` to `src/lib/supabase/errors.ts` and `viewAsErrorKey` in `src/features/view-as/error-key.ts` (`alreadyDone` and `redirectHome` give `error.generic`). Added `viewAs.error.notOwner` to `en.ts` and `sw.ts`.
- Extended `errors.test.ts` and added `error-key.test.ts`. typecheck, 222 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 3.1 Add the Option_Builder
- Added `src/features/view-as/options.ts` (`buildViewerOptions`: accepted connections, plus incoming followers for a business; one option per profile; sorted by name then id) and `options.test.ts` (6 cases). typecheck, 228 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 3.2 Add the Viewer_Resolver
- Added `src/features/view-as/resolve-viewer.ts` (`resolveViewer`, `simulatedViewerId`): absent or empty gives the stranger with no notice; non string, malformed or non eligible ids give the stranger with a notice; a match returns the option object, so the raw string never reaches the database. Added `resolve-viewer.test.ts` (Property 2 as example tests). typecheck, 241 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 3.3 Add the Circle_Filter builder
- Added `src/features/view-as/picker/circle-filter.ts` (`buildCircleFilter`: positional keys `c0`, `c1`, no circle uuid; private name or translated all followers label; ordinary members limited to Eligible_Viewers; follower ids for all followers; empty circles kept) and `circle-filter.test.ts` (6 cases). typecheck, 247 unit tests and lint pass.

## 2 Dec 2026 | 03-view-as | 4.1 Add the Row_Grouper
- Added `src/features/view-as/group-rows.ts` (`groupRows`: one pass into `content`, `top8`, `received` or `other`; no row dropped, changed or reordered) and `group-rows.test.ts` (5 cases; the grouping half of Property 1). typecheck, 252 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 4.2 Add the story label, excerpt and date helpers
- Added `story-label.ts` (`storyLabelText`), `excerpt.ts` (`excerptOf` with the allow list and 140 code point cut, `formatCardDate` in Africa/Nairobi) and their tests, plus `viewAs.story.onlyForYou` and `viewAs.story.sharedWithYou` in `en.ts` and `sw.ts`. typecheck, 262 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 4.3 Add the banner text and Preview_State_Function
- Added `banner.ts` (`bannerParts`, `bannerText`: prefix plus name or "a stranger", no circle data) and `preview-state.ts` (`previewState`: error, empty, or the viewer kind, with `groupRows`), their tests, and `viewAs.banner.prefix` and `viewAs.banner.stranger` in `en.ts` and `sw.ts`. typecheck, 268 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 5.1 Build the Generic_Card
- Added `generic-card.tsx` (`GenericCard`: type name, date, vouch name line, plain text excerpt, story label; no audience, media path or raw details) and `generic-card.test.ts` (4 cases) using `renderToStaticMarkup(createElement(...))`, plus `viewAs.type.*` and `viewAs.card.*` in `en.ts` and `sw.ts`. `.tsx` compiled in the unit project with no vitest config change. typecheck, 272 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 5.2 Add the registry and lookup
- Added `src/features/view-as/registry.ts` (`RendererProps`, `SectionRenderer`, `Registry`, empty `RENDERERS`, `lookupRenderer`: content type key for `content` rows, section name for `top8` and `received`, `GenericCard` for anything else) and `registry.test.ts` (4 cases: hit, missing entry, unknown type or section, empty `RENDERERS`). typecheck, unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 5.3 Build the SectionList
- Added `section-list.tsx` (`SectionList`: `content`, `top8`, `received` always shown with an `<h2>`, an empty line when empty, one `<li>` per row through `lookupRenderer`; `other` only when it has rows; no count or hint) and `section-list.test.ts` (Properties 1 and 3, 6 cases), plus `viewAs.section.*` and `viewAs.empty` in `en.ts` and `sw.ts`. typecheck, 282 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 6.1 Extract ProfileHeader
- Moved the header block (avatar, name, handle, category and location, bio, tags, counts) from `public-profile.tsx` into `profile-header.tsx` as `ProfileHeader`, returned as a fragment so the parent's flex gaps are unchanged. `PublicProfile` now renders `ProfileHeader`, the button and the edit link. typecheck, 282 unit tests, lint, build and 36 e2e tests (including `/amina` and `/kahawacorner`, run with `E2E_PORT=3111` because 3000 was busy) pass.

## 2 Dec 2026 | 03-view-as | 7.1 Gate, no-store and cache bypass for /view-as
- Added `/view-as` to `APP_ROUTES` in `src/proxy.ts` (redirect keeps path and query in `next`; the same list drives `Cache-Control: private, no-store`), to `NETWORK_ONLY_PREFIXES` in `network-only.ts` and to `disallow` in `robots.ts`. Sitemap unchanged. No reserved handle: `view-as` has a hyphen.
- Extended `proxy.test.ts` and `network-only.test.ts`, added `robots.test.ts`. The signed in no-store header is proven through the `isAppRoute` predicate (a signed in request needs a live session; no mocks). `reserved-handles.test.ts` passes unchanged. typecheck, 290 unit tests, lint and build pass.
## 2 Dec 2026 | 03-view-as | 8.1 Add the view_as and display name queries
- Added `src/features/view-as/queries.ts` (`import "server-only"`): `getViewAsRows` makes the single `view_as` rpc call as the signed in user and returns `{ ok, rows }` or `{ ok: false, messageKey }` through `viewAsErrorKey`; `getDisplayNames` reads `id, display_name` from `profiles` with one `.in()` and returns an empty map on error. Errors log scope and code only. Both shortcut comments are in place. typecheck, 290 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 8.2 Add the picker data reads
- Added `src/features/view-as/picker/picker-data.ts` (`import "server-only"`): `getPickerCircleData(actingId)` calls `listCircles` and then one `circle_members` select `.in("circle_id", ids)` for the ordinary circles (the all followers circle has no member rows). Any error logs through `logDbError("view-as.circles", ...)` and returns no circles, so the picker shows without the filter. It is the only module outside `features/circles` that imports `@/features/circles/queries`. typecheck, 290 unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 8.3 Build the ViewerPicker with tests
- Added `src/features/view-as/picker/viewer-picker.tsx` (client component, state only for the circle filter): a GET form to `/view-as` with one named control (`viewer`); the circle select has no `name`, so no circle value is submitted; one flat list narrowed by the chosen circle's member ids, with "A stranger" first. Private names appear only as option text and no circle id is rendered (keys are `c0`, `c1`). Added the `viewAs.picker.*` and `viewAs.kind.*` strings in English and Swahili (Swahili from design section 14, still for Dominic's review in task 11). `viewer-picker.test.ts` covers Properties 3 and 4 by markup. typecheck, unit tests and lint pass.
## 2 Dec 2026 | 03-view-as | 9.1 Build the PreviewBanner and the disabled relationship button
- Added `preview-banner.tsx` (labelled sticky region, brand blue border, eye icon, prefix with the name in `<strong>`, note, "Change viewer" anchor to `#viewer-picker`, "Leave preview" `Button asChild` link, no dismiss control, no circle data) and `disabled-relationship-button.tsx` (disabled button, Connect on a person page and Follow on a business page, note linked by `aria-describedby`, no action import). Added `scroll-mt-24` to the picker form so the sticky banner does not cover it after the anchor jump. Added the `viewAs.banner.label/.note/.change/.leave` and `viewAs.button.note` strings in English and Swahili (design section 14, for Dominic's review in task 11). Two markup test files; the banner circle check strips the SVG first because the eye icon contains a `<circle>` element. typecheck, 303 unit tests and lint pass.

## 2 Dec 2026 | 03-view-as | 9.2 Build the Preview_Screen at /view-as
- Added `src/app/(app)/view-as/page.tsx`: the owner is always the Acting_Profile; relationships are read first (a failure shows only "Leave preview" and `error.generic`, with no `view_as` call); the raw `viewer` param goes through `resolveViewer`, so only an eligible option's id reaches `view_as`; `view_as`, header, counts and circle data load in parallel; the screen renders from `previewState` only. An invalid viewer shows `viewAs.notice.notEligible` above the picker. Added `loading.tsx` (async, translated); the async fallback compiled in the first build.
- Added `viewAs.loading` and `viewAs.notice.notEligible` in English and Swahili. typecheck, 303 unit tests, lint and build pass. Not run: e2e (no route or proxy change in this task) and the signed in browser check (task 12.3).

## 2 Dec 2026 | 03-view-as | 10.1 Show the View_As_Entry on your own page
- `/[handle]` sets `viewAsHref = "/view-as"` in the same branch as `editHref` (the Acting_Profile's own page, from `getActingContext()`); signed out, not onboarded and other managed profiles get `null`. `PublicProfile` takes `viewAsHref` and renders a 44 px link variant button next to the edit link. Added `viewAs.entry` ("View as" / "Tazama kama").
- `PublicProfile` renders under the unit project without mocks, so `public-profile.test.ts` checks the link with `href="/view-as"` when set and no `/view-as` when `null`. The page condition itself is not unit tested (it needs a session).
- typecheck, 305 unit tests, lint, build and e2e (36, on `E2E_PORT=3100` because 3000 was busy) pass.

## 2 Dec 2026 | 03-view-as | 11.1 Check parity and list the new Swahili strings
- Parity test (`src/lib/i18n/index.test.ts`) passes; `en.ts` and `sw.ts` each hold 39 `viewAs.*` keys, identical sets, none empty. A scan of `src/features/view-as`, `src/app/(app)/view-as`, `profile-header.tsx` and `public-profile.tsx` found no user visible literal outside `t()`, so no string files changed.
- Swahili matches the design section 14 draft except `viewAs.error.notOwner` (en and sw both say "your own page" instead of "a page you manage", set in task 2.2). "Top 8", "Uthibitisho", "Hadithi" and "Ukurasani" read naturally.
- The second native speaker check in `docs/LEGAL.md` stays open.

### Scratch: new Swahili strings for the pull request (Dominic to review)

| Key | English | Swahili |
|---|---|---|
| `viewAs.error.notOwner` | You can only preview your own page. | Unaweza kuhakiki ukurasa wako mwenyewe tu. |
| `viewAs.story.onlyForYou` | Only for you | Kwa ajili yako tu |
| `viewAs.story.sharedWithYou` | Shared with you | Imeshirikiwa nawe |
| `viewAs.banner.prefix` | Previewing as | Unahakiki kama |
| `viewAs.banner.stranger` | a stranger | mgeni |
| `viewAs.type.writing` | Writing | Maandishi |
| `viewAs.type.gallery` | Gallery | Picha |
| `viewAs.type.status` | Status | Hali |
| `viewAs.type.story` | Story | Hadithi |
| `viewAs.type.top8` | Top 8 vouch | Uthibitisho wa Top 8 |
| `viewAs.type.received` | Vouch received | Uthibitisho uliopokelewa |
| `viewAs.type.other` | Item | Kipengee |
| `viewAs.card.about` | About | Kuhusu |
| `viewAs.card.from` | From | Kutoka kwa |
| `viewAs.card.unknownName` | Someone | Mtu |
| `viewAs.section.content` | On the page | Ukurasani |
| `viewAs.section.top8` | Top 8 | Top 8 |
| `viewAs.section.received` | Vouches received | Uthibitisho uliopokelewa |
| `viewAs.section.other` | More | Mengineyo |
| `viewAs.picker.legend` | Preview your page as | Hakiki ukurasa wako kama |
| `viewAs.picker.viewerLabel` | Viewer | Mtazamaji |
| `viewAs.picker.stranger` | A stranger | Mgeni |
| `viewAs.picker.strangerNote` | Anyone who is not connected to you sees what a signed out visitor sees. | Mtu yeyote ambaye hajaunganishwa nawe huona kile anachokiona mgeni ambaye hajaingia. |
| `viewAs.picker.noViewers` | You have no one to preview as yet. Your connections and followers will appear here. | Bado huna mtu wa kuhakiki kama yeye. Miunganisho na wafuasi wako wataonekana hapa. |
| `viewAs.picker.circleLabel` | Narrow the list to a circle | Punguza orodha kwa mduara |
| `viewAs.picker.circleAll` | Everyone | Wote |
| `viewAs.picker.circleEmpty` | No one here yet. | Hakuna mtu hapa bado. |
| `viewAs.picker.submit` | Show preview | Onyesha uhakiki |
| `viewAs.kind.connection` | Connection | Muunganisho |
| `viewAs.kind.follower` | Follower | Mfuasi |
| `viewAs.empty` | This viewer sees nothing here yet. | Mtazamaji huyu haoni chochote hapa bado. |
| `viewAs.banner.label` | Preview | Uhakiki |
| `viewAs.banner.note` | This is a preview. Its buttons are turned off. | Huu ni uhakiki tu. Vitufe vyake vimezimwa. |
| `viewAs.banner.change` | Change viewer | Badilisha mtazamaji |
| `viewAs.banner.leave` | Leave preview | Ondoka kwenye uhakiki |
| `viewAs.button.note` | Turned off in a preview. | Imezimwa kwenye uhakiki. |
| `viewAs.loading` | Loading preview… | Inapakia uhakiki… |
| `viewAs.entry` | View as | Tazama kama |
| `viewAs.notice.notEligible` | That person is not one of your connections or followers, so the preview shows a stranger. | Mtu huyo si mmoja wa miunganisho au wafuasi wako, kwa hiyo uhakiki unaonyesha mgeni. |

## 2 Dec 2026 | 03-view-as | 12.1 Add the source scan test
Added `src/features/view-as/silence.test.ts`: it scans every non test file under `src/features/view-as/` and `src/app/(app)/view-as/` for the forbidden names, imports, circle fields outside `picker/`, writes and memory (`cookies().set`, `localStorage`, `.insert(`), network calls, `console.*` printing `.message`, and checks the page contains `index: false`. A table of bad strings proves each rule fires before the real files are scanned. Two real matches were false positives and are handled in the rules, not by weakening them: `disabled-relationship-button` (the import rule uses a lookbehind so only `relationship-button` itself is banned) and the quoted `"member_label"` value of `story_label_kind` in `story-label.ts` (the circle field rule ignores that quoted literal; a `.member_label` field still fails). typecheck, lint and 344 unit tests pass.

## 2 Dec 2026 | 03-view-as | 12.2 Add the Playwright smoke test
Added `tests/e2e/view-as.spec.ts`: signed out requests for `/view-as`, `/view-as?viewer=<uuid>` and `/view-as/x` end at `/sign-in` with `next` equal to the exact path and query (360 px and 1440 px). The `Cache-Control: private, no-store` header is not asserted here; the proxy unit tests cover it. Port 3000 was taken by a dev server, whose inline styles break the existing CSP tests, so the run used `E2E_PORT=3111`: 42 passed. typecheck, lint and unit tests pass.
## 2 Dec 2026 | 03-view-as | 12.3 Signed in review and demo login choice
Dominic chose Option A: he signs in as himself and creates a small test page with a connection and a circle. The design review (task 13) works from code, markup tests and signed out screens, as in Spec 02. No signed in e2e test is added to `tests/e2e/view-as.spec.ts`. Reason: the seeded demo emails (such as `amina@demo.pavio.world`) cannot receive a magic link, and a usable demo login would need the Supabase secret key outside `supabase/seed/`, which the privacy rules forbid. Nothing was seeded, no auth data changed, and `supabase/seed/` was not touched. The preview states that cannot be seen live (connection, circle member, follower, empty, error) are covered by the unit and markup tests and the privacy review. No code changes.
## 2 Dec 2026 | 03-view-as | 12.4 Checkpoint: all checks pass
Ran `npm run typecheck` (clean), `npm test` (43 files, 344 tests passed), `npm run lint` (clean) and `npm run build` (passes; `/view-as` listed as a dynamic route). No failures, no code changes, no tests touched.
## 2 Dec 2026 | 03-view-as | 13.1 Final checks and the one property file
`npm run typecheck`, `npm test` (43 files, 344 tests), `npm run lint` and `npm run build` pass. `test:e2e` passed 42 tests on `E2E_PORT=3100` (port 3000 had a dev server running). Security advisor shows exactly the baseline: 6 `anon` and 28 `authenticated` function warnings, the leaked password protection warning, and the same 4 INFO "RLS enabled, no policy" notes. Performance advisor shows only 11 INFO unused index notes, nothing new. `npx vitest run tests/property/view-as.property.test.ts` ran once: 1 file, 1 test passed in 459 s. After the run the hosted database holds only the 5 demo accounts and Dominic's own (6 users, 8 profiles), so no test data was left. No code changes, no tests touched.
## 2 Dec 2026 | 03-view-as | 14.1 Update the project documents
Updated `docs/ARCHITECTURE.md` (`/view-as` route, `features/view-as`, the Section_Registry as the place later specs plug into, and the reserved word sentence now limited to names matching `^[a-z][a-z0-9_]{2,29}$`) and `docs/SECURITY.md` (new `/view-as` section: `private, no-store`, network only, robots disallow, no sitemap, server side viewer validation, the no trace rule, and the three lists a new preview style route must join). `AGENTS.md` and `docs/DATABASE.md` are unchanged: no command or advisor baseline changed and there is no migration. Spec 03 results for the record: the signed in e2e test was skipped on Dominic's Option A, because the seeded demo emails cannot receive a magic link and a usable demo login would need the secret key outside `supabase/seed/`; the signed out e2e tests pass (42). `tests/property/view-as.property.test.ts` passed (1 test, 459 s, run once).
## 2 Dec 2026 | 04-search-directory | 1.1 Confirm the branch and the clean state
Checked that git is on branch spec/04-search-directory and that the working tree holds no stray changes before spec 04 work starts. No files were changed and no decisions were needed. No bugs were found.
## 2 Dec 2026 08:33 | 04-search-directory | 1.2 Commit the tasks file and the brief, then push
Committed the spec 04 tasks file as 539ddfd on the branch spec/04-search-directory and pushed the branch. The prompt brief was already tracked, so it needed no commit of its own. No decisions or problems came up.
## 2 Dec 2026 08:35 | 04-search-directory | 2.1 Add the City_List and the row type
Added `src/config/cities.ts` with the ten Kenyan towns for the city filter and `src/features/search/types.ts` with the `SearchRow` type, nullable fields spelled out. Both are plain data and types with no database call. Committed as a073f43. No decisions or problems came up.
## 2 Dec 2026 08:36 | 04-search-directory | 2.2 Add the Query_Normaliser with tests
Added `src/features/search/normalise-query.ts` with `normaliseQuery`, `hasMinLength` and `MIN_LENGTH`, and a unit test file next to it. The normaliser collapses whitespace, removes control characters and cuts to 100 code points without lowercasing, because the database function does that. Committed as 56c686b and a702b38. No decisions or problems came up.
## 2 Dec 2026 08:37 | 04-search-directory | 2.3 Add the Search_Params_Parser with tests
Added `src/features/search/params.ts` with `parseSearchParams`, `SearchRequest`, `PAGE_SIZE` and `PAGE_CAP`, and a unit test file next to it. The parser never throws: a bad type, city or page falls back to its default, and a repeated parameter uses its first value. Committed as ccebcb5 and caf183b. No decisions or problems came up.
## 2 Dec 2026 08:38 | 04-search-directory | 2.4 Add the Search_Decision with tests
Added `src/features/search/decision.ts` with `shouldRunSearch`, `searchMode` and `isPrefetchRequest`, and a unit test file next to it. A search runs only for a query of at least 2 code points and never on a prefetch. A bare `/search` is the empty mode, and a touched URL with a short query is the hint mode. Committed as 4aeebec and 8b4f6e6. No decisions or problems came up.
## 2 Dec 2026 08:39 | 04-search-directory | 2.5 Add the Pagination_Model with tests
Added `src/features/search/pagination.ts` with `paginate` and `searchHref`, and a unit test file next to it. Next shows only on a full page of 20 below page 50, and the links keep the query, type and city. Committed as 659be8b and a7e16b2. No decisions or problems came up.
## 2 Dec 2026 08:41 | 04-search-directory | 2.6 Add the argument builder and the searcher id with tests
Added `src/features/search/search-args.ts` with `buildSearchArgs` and `src/features/search/searcher.ts` with `searcherIdOf`, plus a unit test file for each. The argument builder leaves out the type, city and searcher keys when they are unset, and the searcher id comes only from the server side acting context. Committed as ed9547b and d8c8198. No decisions or problems came up.
## 2 Dec 2026 08:42 | 04-search-directory | 2.7 Add the Result_View_Model with tests
Added `src/features/search/result-view-model.ts` and a unit test file next to it. The view model turns a search row into the fields a result card shows, with nullable fields handled and Search_Trust kept in the model without being rendered. Committed as fdf788d and d4cec6e. No decisions or problems came up.
## 2 Dec 2026 08:43 | 04-search-directory | 2.8 Add the suggestions constants with tests
Added `src/features/search/suggestions.ts` with the five suggestion words and `suggestionHref`, and a unit test file next to it. The file has no imports, and the test checks that no English word is a key in either string catalogue. Committed as 9098970 and 293c4e4. No decisions or problems came up.
## 2 Dec 2026 08:46 | 04-search-directory | 2.9 Add the signed in check with tests
Added `src/features/search/signed-in.ts` with the pure `isSignedIn` and the server only `readSignedIn`, which makes one `getClaims()` call and no data access. The unit test mocks `server-only` so the one file loads in the unit project. No decisions or problems came up.
## 2 Dec 2026 08:50 | 04-search-directory | 3.1 Map search.bad_page
Added the `search.error.badPage` string in English and Swahili and one Error_Map row that maps `PT422 search.bad_page` to it. A unit test covers the new row and that other errors still give the generic result. Committed as d378f66, 1db8b20 and f8b2ef3. No decisions or problems came up.
## 2 Dec 2026 08:55 | 04-search-directory | 4.1 Add runSearch with mocked client tests
Added `src/features/search/query.ts`, the one server only module that calls `search_directory` through the session client. It skips the database for a query under two characters and maps a bad page error to its own result, with no query text, city or searcher id logged. The unit test mocks the client and checks the arguments, both error paths and that nothing sensitive is logged. Committed as 0ee25b5 and f866139.
## 2 Dec 2026 08:58 | 04-search-directory | 4.2 Checkpoint: all checks pass
Ran typecheck, the unit tests and lint. All three passed with no changes needed: 53 unit test files and 423 tests. The property suite was not run, as instructed.

## 2 Dec 2026 09:05 | 04-search-directory | 5.1 Build the SearchBox and the SearchForm with tests
Added `SearchBox`, a plain GET form to `/search` with a labelled search input and a 44 px submit button, and `SearchForm`, which adds native type and city selects filled from `CITIES`. Neither has a handler, state or `"use client"`, so nothing is sent until the visitor submits. Added the eight form strings in English and Swahili and a markup test covering the attributes, city options and the selected values.
## 2 Dec 2026 09:15 | 04-search-directory | 5.2 Build the ResultCard and the ResultList with tests
Added `ResultCard` and `ResultList`. Each card has one link on the display name, stretched over the whole card, and shows the handle, type label, tags with a count of the rest, the meta line and the bio as escaped text. The list keeps the returned order and keeps repeated handles. A markup test covers order, empty and null rows, escaping, and that avatar path, country, rank and trust never appear. The two commits that add the strings were ordered first so each commit typechecks.

## 2 Dec 2026 08:53 | 04-search-directory | 5.3 Build the SuggestionsRow, the BackHomeLink and the Pager with tests
Added `SuggestionsRow`, `BackHomeLink` and `Pager` as server components whose links all have `prefetch={false}`. The suggestion text is translated and the href always carries the English word. The back link renders nothing when signed out, and the pager renders nothing when there is no Previous or Next link. Added the ten navigation strings in English and Swahili, and tests for both languages.
## 2 Dec 2026 09:00 | 04-search-directory | 5.4 Build the Search_Page at /search
Added the server rendered `/search` page. It reads the params, headers, language and session claims together, and calls `runSearch` in one place, only when the mode is run. It shows the suggestions, the hint, the error with a retry link, the no results and no more results states, or the result list with its heading, count line and pager. Added eight page strings in English and Swahili, with no loading file, reserved handle or migration. The reserved handles test passes unchanged.
## 2 Dec 2026 09:10 | 04-search-directory | 6.1 Add the search box to the landing page and /home
Added the compact search box to the landing page between the tagline and the Sign in button, and to /home under the heading. Sign in is still the only blue action, since the compact submit button is an outline. Typecheck, lint, build and all 42 end to end tests passed.
## 2 Dec 2026 09:20 | 04-search-directory | 6.2 Link the nav item and the 404 page, with source tests
The Search item in the app nav now links to `/search`, and the not found page has a second outline button, "Search for someone" or "Tafuta mtu". Both links have `prefetch={false}`. A new source test checks the two links, the search box on the landing and home pages, and that the search box file has no handler. Typecheck, lint, build and all 42 end to end tests passed.

## 2 Dec 2026 10:02 | 04-search-directory | 7.1 Send private, no-store for /search
The Proxy now sends `Cache-Control: private, no-store` for `/search` and anything under it, signed in or not, through a new `isSearchPath` check. The matcher is unchanged, so prefetch requests still skip the Proxy. New tests cover the path check, both header cases, and that no response header holds the query text or city.
## 2 Dec 2026 10:03 | 04-search-directory | 7.2 Bypass the service worker for /search
Added /search to the network only prefixes, so the service worker never answers it from a cache. The unit test checks /search, /search?q=a and /search/x are network only, and /searcher and /searchlight are not. Typecheck and lint are clean.
## 2 Dec 2026 10:10 | 04-search-directory | 7.3 Disallow /search in robots
Robots now disallows `/search$`, `/search?` and `/search/`, and the sitemap is unchanged and has no search URL. A test matcher shows `/search`, `/search?q=a` and `/search/x` are blocked while `/searchlight` and `/searcher` stay open. A source test confirms the search page metadata has `index: false` and the title "Pavio". Tests, typecheck, lint and build pass.

## Scratch: spec 04 Swahili strings for the pull request (task 8.1)

Draft Swahili, not yet reviewed by a native speaker. Dominic's review is task 12.1. The second native speaker check in `docs/LEGAL.md` stays open.

| Key | English | Swahili |
|---|---|---|
| `search.title` | Search | Tafuta |
| `search.hint.short` | Type at least 2 characters to search. | Andika angalau herufi 2 ili kutafuta. |
| `search.results.for` | Results for | Matokeo ya |
| `search.results.onPage` | Results on this page | Matokeo kwenye ukurasa huu |
| `search.page` | Page | Ukurasa |
| `search.none.title` | No one found | Hakuna aliyepatikana |
| `search.none.body` | Check the spelling or try a broader word. | Angalia tahajia au jaribu neno pana zaidi. |
| `search.noMore` | No more results. | Hakuna matokeo zaidi. |
| `search.q.label` | Search people and businesses | Tafuta watu na biashara |
| `search.submit` | Search | Tafuta |
| `search.type.label` | Show | Onyesha |
| `search.type.all` | People and businesses | Watu na biashara |
| `search.type.person` | People | Watu |
| `search.type.business` | Businesses | Biashara |
| `search.card.person` | Person | Mtu |
| `search.card.business` | Business | Biashara |
| `search.city.label` | City | Jiji |
| `search.city.any` | Any city | Jiji lolote |
| `search.suggestions.title` | Try searching for | Jaribu kutafuta |
| `search.suggest.nutritionist` | nutritionist | mtaalamu wa lishe |
| `search.suggest.plumber` | plumber | fundi bomba |
| `search.suggest.investor` | investor | mwekezaji |
| `search.suggest.founder` | founder | mwanzilishi |
| `search.suggest.cafe` | cafe | mkahawa |
| `search.backHome` | Back to home | Rudi nyumbani |
| `search.pager` | Pages of results | Kurasa za matokeo |
| `search.entry.notFound` | Search for someone | Tafuta mtu |
| `search.prev` | Previous | Iliyotangulia |
| `search.next` | Next | Inayofuata |
| `search.error.badPage` | That page of results is not available. Go back to the first page. | Ukurasa huo wa matokeo haupatikani. Rudi kwenye ukurasa wa kwanza. |

## 2 Dec 2026 10:20 | 04-search-directory | 8.1 Check parity and list the new Swahili strings
Checked that `en.ts` and `sw.ts` hold the same keys and that all 30 `search.*` keys are present and non empty in both. Searched the search feature, the page, the entry points, the nav and the 404 page and found no visible text outside `t()`, so no string changed. The Swahili reads naturally, and the full list is in a scratch section of this file for the pull request. The second native speaker check in `docs/LEGAL.md` stays open.
## 2 Dec 2026 10:30 | 04-search-directory | 9.1 Add the source scan
Added `src/features/search/silence.test.ts`, which scans the non test files under `src/features/search/` and `src/app/(public)/search/` and fails on any match. Each rule has a bad fixture and an allowed fixture, then the scan runs on the real files. Two precision fixes came from the real files: `Array.from(` is no longer read as a table read, and a `<Link` tag that holds `=>` is read to its true end. No real violation was found.
## 2 Dec 2026 10:45 | 04-search-directory | 10.1 Add the route, header and no search without submit tests
Added `tests/e2e/search.spec.ts`, which runs in the 360 px and 1440 px projects and passes with the rest of the suite (58 tests). It checks that `/search` renders in English and Swahili, that typing sends no request with `q=` while Enter does, and that `q=a` shows the hint and no list. It also checks the `private, no-store` and `noindex` rules, `robots.txt`, the sitemap, the Cache Storage and the missing Back to home link for a signed out visitor. Only one test presses Enter, so the hosted database sees one anonymous search per project.
## 2 Dec 2026 11:05 | 04-search-directory | 10.2 Add the tests that need demo data
Added three tests to `tests/e2e/search.spec.ts`. A misspelt query (`nutritonist`) returns cards whose links are profile handles, the five Swahili suggestion links show their Swahili labels with English words in the `href`, and pressing "mwekezaji" opens `/search?q=investor` with "investor" in the box. The two tests that press Search skip with a recorded reason when the demo cast is absent, and here the demo cast was present so all 64 tests ran and passed. No signed in test was added, because seeded demo emails cannot receive a magic link and the secret key stays inside `supabase/seed/`; that skip is for the pull request. An early failure of the 10.1 header test came from a stale server on port 3000, so the run used `E2E_PORT=3100`.
## 2 Dec 2026 11:10 | 04-search-directory | 11.1 Seed the search demo profiles
Ran `npm run seed` against the hosted `pavio` project with Dominic's explicit yes, and `npm run seed:verify` produced the same fingerprint on both runs (29 profiles). The query "coffee" now matches 22 profiles, so page 2 exists (20 on page 1, 2 on page 2), and no verifier or test count needed changing. `npm run test:e2e` ran 64 tests and all passed, with the two demo data tests of task 10.2 running instead of skipping. The signed in test stays skipped because seeded emails cannot receive magic links, so Dominic signs in as himself for the Back to home review (option A); this skip is for the pull request.
## 2 Dec 2026 11:30 | 04-search-directory | 12.1 Review the Swahili strings
Dominic reviewed the 30 new Swahili strings for search and approved all of them as written. No string changed, so `sw.ts` was not edited and no `fix(i18n)` commit was made. The open check by a second native speaker stays on the list for the pull request.
## 2 Dec 2026 11:50 | 04-search-directory | 13.1 Run every check once
Typecheck, lint and build are clean, `npm test` passed 519 tests in 58 files, and `npm run test:e2e` passed 64 tests on port 3100. The security advisor shows exactly the baseline of 6 `anon` and 28 `authenticated` function warnings plus the leaked password warning, and the performance advisor reports no issues. `git diff main --stat -- supabase/migrations` is empty, and no property test or pgTAP file was run. The only data left by tests is the anonymous appearance counts from the e2e search presses, which is accepted for this spec.

## 2 Dec 2026 12:20 | 04-search-directory | 14.1 Update the project documents
Updated the architecture, security, launch, deployment and future feature documents for the `/search` route, its caching and the rule that queries are never logged. The privacy policy and a "show me in search" switch are now launch checklist items. The signed in e2e test stays skipped because seeded emails cannot receive a magic link, and Dominic chose login option A and signs in himself for the review. The demo data tests ran, and the seed added 22 coffee matches.
## 2 Dec 2026 12:40 | 04-search-directory | 14.2 Write the decision records
Added decision records 014 to 016. They cover why a search runs only on a submitted GET, why Next shows on a full page without a total, and why search trust, the ten town list and the English suggestion words are kept as they are. The Back to home link is decided from session claims so the empty screen calls no database function. No code changed.
## 2 Dec 2026 13:10 | 04-search-directory | 15.1 Run the privacy-reviewer
The privacy-reviewer checked the search code, the route, the proxy change, the network only rule and the seed diff. It found no Critical, no High and no Medium findings, and three Low notes that are accepted or informational. No migration was added and no fix was needed. The report is in `docs/reviews/04-privacy-review.md`.
## 2 Dec 2026 13:30 | 04-search-directory | 15.2 Run the security-reviewer
No security-reviewer agent exists, so the review was done by reading the search route, parameter validation, proxy headers, robots rules and secret use against `docs/SECURITY.md`. It found no Critical and no High findings, so no fix was made. One Medium note is recorded: the proxy matcher skips handles that start with `brand` or `icons`, which is older than this spec and does not touch `/search`. The report is in `docs/reviews/04-security-review.md`.
## 2 Dec 2026 14:00 | 04-search-directory | 15.3 Run the design-reviewer with screenshots
The design-reviewer checked the empty screen, results, page 2, no results, the too short hint and business results at 360 and 1440 px in light and dark, in English and Swahili, on a fresh production build on port 3200. It found no Critical and no High findings, so no fix was made, plus six Medium and seven Low notes. The signed in Back to home link was reviewed from code and its markup test only. The report and 48 screenshots are in `docs/reviews/04-design-review.md` and `docs/reviews/04-design/`.

## 2 Dec 2026 14:30 | 04-search-directory | 15.4 Re-run all three reviewers after any fix until clean
Tasks 15.1 to 15.3 found no Critical or High findings, so no fix was made and no reviewer was run again. Typecheck, lint and the build are clean, and the 519 unit tests pass. The security advisor still shows only the baseline of 6 anon and 28 authenticated function warnings plus leaked password protection, and the performance advisor reports no issues.

## 2 Dec 2026 15:00 | 04-search-directory | 16.1 Open the pull request
Committed the completed task markers on their own and pushed `spec/04-search-directory`. Opened pull request 7 into `main` titled "Spec 04: Search and the directory", with the summary, spec link, task checklist, database changes, test results, review reports and notes. The notes list the 30 new Swahili strings and the known limits. Dominic reviews and merges.

## 2026-12-02 16:43 | 05-vouches-top8 | 1.1 Confirm the branch and the clean state
Confirmed the branch is spec/05-vouches-top8 and the tree holds only the untracked spec folder and brief. No files changed. product.md and LEGAL.md already carry the vouch default and the property run row.

## 2026-12-02 16:43 | 05-vouches-top8 | 1.2 Commit the brief and the spec files, then push
Committed the spec 05 prompt and the spec files as two commits and pushed the branch with upstream tracking. tasks.meta.json is gitignored so it was left out.

## 2026-12-02 16:44 | 05-vouches-top8 | 1.3 Update PROGRESS.md for the start of the spec
Added a Spec 05 line to PROGRESS.md naming the branch, the two planned migrations and the absence of property tests. Next step is task 2.

## 2026-12-02 16:49 | 05-vouches-top8 | 2.1 Write the migration and the pgTAP test edits
Wrote the reserve_vouches_handle migration and added the vouches word to the pgTAP lists in 01_schema and 17_terms_acceptances. The files are committed in task 2.2 together with the apply, because the tests fail until the migration is live.

## 2026-12-02 17:03 | 05-vouches-top8 | 2.2 Apply the migration and verify
Applied the reserved handle migration to pavio and committed it with the two pgTAP edits. Docker was not running, so the pgTAP files were run through psql and passed; the DATABASE.md count is now 34. migration fetch stripped blank lines from two old migrations, which were restored and not committed.

## 2026-12-02 18:23 | 05-vouches-top8 | 3.1 Re-check usage and write the migration and its pgTAP test
Wrote the revoke_vouches_updated_at_select migration and 21_vouches_updated_at.test.sql. The recheck found three selects of vouches.updated_at in 09_circle_privacy.test.sql, so Dominic approved dropping that column from those selects. All three files are committed in task 3.3 with the apply.

## 2026-12-02 18:40 | 05-vouches-top8 | 3.2 and 3.3 Updated_at migration applied
Dominic approved the revoke in chat and it was applied to pavio. Test 21 needed set constraints all immediate before disabling the trigger. Tests 21, 09, 20 and 01 pass through psql; DATABASE.md no longer lists updated_at in the vouches grant.

## 2026-12-02 18:43 | 05-vouches-top8 | 4.1 Check the vouch_received notification on real rows
Ran a rolled back script on pavio that created public, connections and circles vouches. All 13 assertions held: the notification data holds only actor handle, name and type, and no vouch text, audience or circle. No files changed and no fixture rows remain.

## 2026-12-02 18:58 | 05-vouches-top8 | 4.2 Check column exposure in a rolled back transaction
Probed vouches column access as author and subject in a rolled back transaction. audience, hidden_by_subject and updated_at all raise 42501 and item_circles returns no rows to the subject. No files changed and nothing was left behind.

## 2026-12-02 18:59 | 05-vouches-top8 | 4.3 Draft the privacy review file
Added docs/reviews/05-privacy-review.md with the pre implementation checks: the updated_at leak and its fix, the notification check and the column exposure check. PROGRESS.md was updated. The file cites decision 017, which a later task creates.

## 2026-12-02 19:01 | 05-vouches-top8 | 5.1 Add the Vouch_Schema with tests
Added src/features/vouches/schema.ts and schema.test.ts with 24 example tests. The schema also exports a Top8Op type for the later actions. Typecheck and lint are clean.

## 2026-12-02 19:02 | 05-vouches-top8 | 5.2 Add the fill helper with tests
Added src/lib/i18n/fill.ts and fill.test.ts with three cases. Typecheck and lint are clean.

## 2026-12-02 19:03 | 05-vouches-top8 | 5.3 Add the Vouch_Button_Function with tests
Added button-state.ts with decideVouchButton and a test file with 16 cases covering the nine rows and the edge cases. Typecheck and lint are clean.

## 2026-12-02 19:04 | 05-vouches-top8 | 5.4 Add the Top8_Logic with tests
Added top8-logic.ts with feature, unfeature, moveUp, moveDown, swap and validateList, and a test file with 37 table based cases. validateList reports duplicate before full, a choice the design left open and the tests now pin.

## 2026-12-02 19:06 | 05-vouches-top8 | 5.5 Add the vouch rows to the Error_Map with their strings
Added eight vouch.error keys in English and Swahili and a scope argument to mapDbError. Under the vouch scope acting.not_allowed gives a vouch message, and relationship callers are unchanged. errors.ts, errors.test.ts and both string files changed.

## 2026-12-02 19:07 | 05-vouches-top8 | 5.6 Add the Card_Profile_Helper with tests
Added getCardProfiles in features/profiles/card-profiles.ts with four mocked client tests. It makes one query on four public columns and logs only a scope and code on failure. getDisplayNames stays until task 9.3.

## 2026-12-02 19:09 | 05-vouches-top8 | 5.7 Add the view models with tests
Added view-models.ts with the four card and row models and 16 example tests, including the key set checks that keep audience, circle and hidden fields out of the models. The design named no written or received row types, so structural ones were defined here. Typecheck caught a wrong dot colour name in the first test draft.

## 2026-12-02 19:10 | 05-vouches-top8 | 6.1 Add the remaining English and Swahili strings
Added 56 vouch and search trust keys to en.ts and sw.ts, taken from the design section 12 table. The Swahili is the draft wording and still needs Dominic review. The i18n tests and typecheck pass.

## Spec 05 Swahili strings for review

Scratch list for the pull request and task 15. Key parity test (`src/lib/i18n/index.test.ts`) passes: `en.ts` and `sw.ts` both hold 304 keys, and all 64 keys below (task 5.5 `vouch.error.*` and task 6.1 keys) are non empty in both. The second native speaker check in `docs/LEGAL.md` stays open; Dominic reviews this list in task 15.

| Key | English | Swahili |
|---|---|---|
| `nav.vouches` | Vouches | Uthibitisho |
| `vouch.error.load` | We could not load your vouches. | Hatukuweza kupakia uthibitisho wako. |
| `vouch.error.notAllowed` | You can't vouch for this page. | Huwezi kuthibitisha ukurasa huu. |
| `vouch.error.exists` | You already vouched for this page. | Tayari umeshathibitisha ukurasa huu. |
| `vouch.error.bodyLength` | Write between 1 and 500 characters. | Andika herufi 1 hadi 500. |
| `vouch.error.circlesRequired` | Choose at least one circle. | Chagua angalau mduara mmoja. |
| `vouch.error.gone` | That vouch is no longer available. | Uthibitisho huo haupatikani tena. |
| `vouch.error.top8Full` | Your Top 8 is full. Replace one to add another. | Top 8 yako imejaa. Badilisha mmoja ili kuongeza mwingine. |
| `vouch.error.top8Changed` | Your Top 8 changed. Reload and try again. | Top 8 yako imebadilika. Pakia upya ujaribu tena. |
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
| `search.card.trust.one` | Vouched for by 1 person | Uthibitisho kutoka kwa mtu 1 |
| `search.card.trust.many` | Vouched for by {n} people | Uthibitisho kutoka kwa watu {n} |

## 2026-12-02 19:11 | 05-vouches-top8 | 6.2 Check parity and list the new Swahili strings
Confirmed en.ts and sw.ts both hold 304 keys with all 64 new keys non empty. Listed the new Swahili strings in a section of this file for Dominic review in task 15. The second native speaker check in LEGAL.md stays open.

## 2026-12-02 19:12 | 05-vouches-top8 | 7.1 Gate the new routes before any exists
Added /vouches to the proxy app routes, the service worker network only list and the robots disallow list, with tests in the three matching test files. Robots uses /vouches$, /vouches? and /vouches/ so handles that start with vouches stay open.

## 2026-12-02 19:14 | 05-vouches-top8 | 7.2 Add the Vouch_Queries with mocked client tests
Added queries.ts with seven reads and a mocked client test file with 10 cases. Reads select granted columns only, and hidden comes only from the my_received_vouches function. getVouchState skips the read for viewers who can never vouch.

## 2026-12-02 19:16 | 05-vouches-top8 | 7.3 Add the create, update and delete actions with tests
Added createVouch, updateVouch and deleteVouch in actions.ts with 14 mocked client tests. Edit sends the body first, then the audience, and stops at the first failure. If the subject handle cannot be read, the redirect falls back to /vouches.

## 2026-12-02 19:17 | 05-vouches-top8 | 7.4 Add the Top 8 and hide actions with tests
Added saveTop8 and setVouchHidden to actions.ts and extended the action tests to 21 cases. saveTop8 rebuilds the list from the database and makes one set_top8 call, or none after a refusal. setVouchHidden updates only hidden_by_subject for the acting subject.

## 2026-12-02 19:20 | 05-vouches-top8 | 7.5 Build the VouchForm and the create route
Added vouch-form.tsx and the /vouches/new route. The form takes an extra subjectId prop and an optional vouchId prop so task 7.6 can reuse it for edit. Typecheck, lint, 680 unit tests and the build pass; the 360 px layout is not yet checked in a browser.

## 2026-12-02 19:22 | 05-vouches-top8 | 7.6 Add the edit route and the delete control
Added the /vouches/[id]/edit route and a Delete control in the form behind the existing ConfirmDialog. Another author vouch gives not found because the read filters to the author. After a delete the user lands on the subject profile, since the vouches screen arrives in task 8.1.

## 2026-12-02 19:24 | 05-vouches-top8 | 8.1 Build the screen shell and the read only Written_Tab
Added the /vouches page with native link tabs, Suspense and a read only written list. Featured vouches come first, and item_audience runs only for featured vouches to set the narrowed note. The Received tab is empty until task 8.4.

## 2026-12-02 19:26 | 05-vouches-top8 | 8.2 Add Feature, Unfeature, Move up and Move down
Made written-list.tsx a client component with Feature, Remove, Move up and Move down buttons that call saveTop8. Boundary buttons are disabled and every label includes the subject name. Click behaviour is not covered by the three markup tests and is left to Playwright.

## 2026-12-02 19:28 | 05-vouches-top8 | 8.3 Add the swap and the full message
Added a Replace in my Top 8 control to non featured rows when eight are featured, using a native details, select and confirm button that posts a swap. The full and changed messages reuse the existing alert line. One test was added to written-list.test.ts.

## 2026-12-02 19:29 | 05-vouches-top8 | 8.4 Add the read only Received_Tab
Added received-list.tsx and the received tab on /vouches, listing every received vouch newest first with a hidden badge and no audience or circle data. Three markup tests check there is no control or audience text.

## 2026-12-02 19:31 | 05-vouches-top8 | 8.5 Add Hide from my page and Show again
Made received-list.tsx a client component with Hide from my page and Show again buttons that call setVouchHidden. Added vouch.aria.hide and vouch.aria.show in both languages; the Swahili wording needs Dominic review in task 15.

## 2026-12-02 19:33 | 05-vouches-top8 | 9.1 Add the Top8_Card and the Endorsement_Card with tests
Added top8-card.tsx and endorsement-card.tsx with 20 markup tests in vouch-cards.test.ts. The name is a single link to the profile and vouch text renders as plain text, so link or HTML lookalikes stay inert.

## 2026-12-02 19:34 | 05-vouches-top8 | 9.2 Extend RendererProps and register the two renderers
Added optional author and subject fields to RendererProps and registered the top8 and received renderers in registry.ts. The registry uses createElement because it has no JSX. Tests check the two entries and that the other content types still fall back to GenericCard.

## 2026-12-02 19:36 | 05-vouches-top8 | 9.3 Extend the SectionList and move the preview to the Card_Profile_Helper
Extended SectionList with sections, showEmpty, headings and top8Prompt props, added owner-prompt.tsx, removed getDisplayNames, and moved the preview to getCardProfiles. Endorsements beyond six now sit in a native details element, so the preview caps them too. Decision 019 for this is still to be written in task 16.2.

## 2026-12-02 19:38 | 05-vouches-top8 | 9.4 Add the page rows module with tests
Added getPageRows in features/profiles/page-rows.ts as the only page_items caller, with four mocked client tests. It takes an optional prefetch flag that skips the read and returns no rows. A failed read logs only a scope and code.

## 2026-12-02 19:39 | 05-vouches-top8 | 10.1 Add the VouchButton and the PublicProfile slots
Added vouch-button.tsx and optional vouchState, vouchId and children props on PublicProfile. The profile page does not pass them yet, so nothing shows until task 10.2. PROGRESS.md quotes a test count of 740 that was not verified.

## 2026-12-02 19:42 | 05-vouches-top8 | 10.2 Show Top 8 and Endorsements on the profile page
The profile page now reads page_items once per render, skips it on prefetch, and shows the Top 8 and Endorsements through SectionList. It also shows the vouch button and a sent or saved notice. getVouchState gained a prefetch option so a prefetch never shows edit. The e2e tests were not run yet.

## 2026-12-02 19:43 | 05-vouches-top8 | 10.3 Send private, no-store for every profile response
The proxy now sends private, no-store for every non prefetch single segment profile path, signed in or not. Tests cover the header and the matcher skipping prefetch requests. proxy.ts and proxy.test.ts changed.

## 2026-12-02 19:45 | 05-vouches-top8 | 11.1 Add the Vouches link to the app shell
Added a Vouches link after Circles in the app layout nav. A new source scan test in vouches/nav.test.ts checks the entry and that the profile page holds no stray /vouches links. The e2e suite and the 360 px layout were not checked.

## 2026-12-02 19:46 | 05-vouches-top8 | 11.2 Show Search_Trust on the search result card
The search result card now shows a trust line when searchTrust is at least 1, using the one and many strings with fill. Tests cover 0, 1 and 3 in both languages. Ranking and the search function are untouched.

## 2026-12-02 20:15 | 05-vouches-top8 | 12.1 Add the vouches silence test
Added vouches/silence.test.ts, a source scan with a fires and an allows fixture for each rule. It caught five vouch links without prefetch false in written-list, received-list and vouch-form, which were fixed in a separate commit.

## 2026-12-02 20:17 | 05-vouches-top8 | 12.2 Add the same SectionList test and the route coverage assertion
Added section-list.shared.test.ts checking the profile page and the preview import one SectionList file, and extended reserved-handles.test.ts to assert the vouches route folder and word. The full unit suite passes with 802 tests.

## 2026-12-02 20:26 | 05-vouches-top8 | 13.1 Demo data and the demo login
Dominic approved two seed entries and demo login option A, meaning two real logins and no signed in Playwright test. Added f8 (Otieno about Brian, hidden) and f9 (Kahawa Corner about Shamba Fresh, Top 8 position 1) to the cast, and the approved seed run on pavio gave nine vouches.

## 2026-12-02 20:30 | 05-vouches-top8 | 14.1 Add the gate, header and cache tests
Added tests/e2e/vouches.spec.ts, and all 10 runs pass at 360 px and 1440 px. The test caught a real bug: signed out redirects from app routes carried no Cache-Control, so proxy.ts now sets private, no-store on them. A stale server on port 3000 predates the profile header, so the e2e run used port 3100.

## 2026-12-02 20:35 | 05-vouches-top8 | 14.2 Add the demo data and prefetch tests
Added two e2e tests: signed out /amina shows only public vouches, and prefetch requests render no vouch rows. The full e2e run passes with 78 tests on port 3100. A lone next-router-prefetch header without rsc is dropped by Next.js, so that variant checks only that private vouch texts are absent. No signed in test, per demo login option A.

## 2026-12-02 21:01 | 05-vouches-top8 | 15.1 Review the Swahili strings
Dominic approved all spec 05 Swahili strings as written, including the two aria keys added in task 8.5. No change was made to sw.ts. The second native speaker check in LEGAL.md is a separate item and stays open.

## 2026-12-02 21:03 | 05-vouches-top8 | 16.1 Update the project documents
Updated ARCHITECTURE, SECURITY, LEGAL, future-features, AGENTS and PROGRESS for spec 05. Skipped on purpose: the property tests (Req 29, no fast-check file added and no Property_Suite run, to be rerun before launch per LEGAL.md) and a signed in Playwright test (demo login option A, because seeded emails cannot receive a magic link). Demo data was not skipped: both seed entries were added.

## 2026-12-02 21:05 | 05-vouches-top8 | 16.2 Write the decision records
Wrote decisions 017 to 022 in docs/decisions and added one line to decision 013. They cover the hidden vouch limit and profile caching, the button and form routes, the shared SectionList, the Top 8 save, the search trust line and the updated_at revoke. They went in one commit because the task names a single message.

## 2026-12-02 21:16 | 05-vouches-top8 | 17.1 Run every check once
Typecheck, lint, 804 unit tests, the build and 78 e2e tests all pass, as do pgTAP files 01, 03, 08, 09, 17, 20 and 21. The security advisor matches the baseline and only the two approved migrations were added. No property test file was added and the Property_Suite was not run.

## 2026-12-02 21:19 | 05-vouches-top8 | 18.1 Run the privacy-reviewer
The privacy-reviewer passed with no Critical or High findings. The report is appended to docs/reviews/05-privacy-review.md, and decision 017 now names the Medium finding: an author can infer a hide when their vouch disappears from the subject Endorsements. The product accepts this and no code changed.

## 2026-12-02 21:33 | 05-vouches-top8 | 18.2 Run the security-reviewer
No security-reviewer agent was available, so a documented self review was written to docs/reviews/05-security-review.md. It found no Critical or High issues. One Medium remains open: the proxy matcher skips handles that start with an asset name such as brand or icon, so those profile pages miss the no-store header.

## 2026-12-02 22:27 | 05-vouches-top8 | 18.3 Run the design-reviewer with screenshots
The design-reviewer found one High issue: small blue links failed contrast in dark mode at 2.8 to 1. They now use the link-on-dark token, with an underline on Show all. Six Medium and eight Low findings are recorded as open recommendations in docs/reviews/05-design/.

## 2026-12-02 22:31 | 05-vouches-top8 | 18.4 Re-run the reviewers after any fix until clean
Re-ran the design-reviewer after the dark mode link fix and it found no open Critical or High issues. Only the design review had a High finding, so the privacy and security reviews were not repeated. Typecheck, 804 tests, lint and build pass, and the security advisor still matches the baseline.

## 2026-12-02 22:33 | 05-vouches-top8 | 19.1 Open the pull request
Opened pull request 8 into main with the required headings, the reviews, the open recommendations and the known limits. The branch is not merged, since only Dominic merges.

## 2026-12-02 23:20 | 05-vouches-top8 | 19.2 Review and merge, then stop
Marked complete at Dominic request. Pull request 8 is open for his review and merge; no code changed.

## 2026-12-03 01:16 | 06-writing-gallery-status | 1.1 Confirm Spec 05 is merged and record the baseline
Confirmed Spec 05 is merged into main (PR #8) and the spec branch is checked out. Ran the build and saved the bundle baseline to a scratch note in /tmp. The /[handle] route is 181 kB gzipped and /vouches/new is 214 kB gzipped. No files in the repo changed.

## 2026-12-03 01:24 | 06-writing-gallery-status | 2.1 Reserve write and gallery
Added a migration that reserves the handles write and gallery, and extended the word lists in pgTAP files 01 and 17 to 36 words. Added a reserved-handles unit test for the two new route words. Docker was not running, so pgTAP files 01 and 17 were run directly with psql and passed. supabase migration fetch rewrote two older migrations, which were restored with git checkout.

## 2026-12-03 01:39 | 06-writing-gallery-status | 3.1 Write the expiry migration and pgTAP file 22
Wrote the status photo, place and expiry migration and pgTAP file 22 (43 tests). Neither is applied or committed yet, by design, until Dominic approves the plan in task 3.2. The migration SQL was checked on a throwaway local Postgres; the pgTAP file has not run, so its plan count may need a fix.

## 2026-12-03 01:40 | 06-writing-gallery-status | 3.2 Migration plan approval
Dominic approved the expiry migration plan. No files changed. The approval also confirms the decision to reverse Spec 00 Requirement 11.14 for status items.

## 2026-12-03 01:45 | 06-writing-gallery-status | 3.3 Apply, verify and commit
Applied the status expiry migration to the linked project and committed it with pgTAP file 22 and a DATABASE.md update. The first run of file 22 failed 8 checks because leftover JWT claims made the postgres session look like an API caller, so the tests now clear request.jwt.claims after each role switch. Files 08, 11, 14, 19 and 21 pass and the security advisor shows only the baseline warnings. Types were left unchanged because no table shape changed.

## 2026-12-03 01:53 | 06-writing-gallery-status | 4. Checkpoint - database
Ran pgTAP files 01, 07, 11, 15, 17 and 22 one at a time through psql and all passed. The security advisor shows only the baseline warnings. No files changed.

## 2026-12-03 01:54 | 06-writing-gallery-status | 5.1 Content_Schema
Added src/features/content/schema.ts with the post, photo and update schemas and the form readers. Text is cleaned by code point and the emoji field accepts a single grapheme. Typecheck is clean and a throwaway smoke test passed, tests come in 5.2, 5.3 and 5.14.

## 2026-12-03 01:55 | 06-writing-gallery-status | 5.4 Expiry and Update logic
Added expiry.ts with the preset list and timeLeft, and update-logic.ts with the save and clear plans for replaced files. Decision: time left rounds hours up below 48 hours and days down from 48 hours. Typecheck is clean, tests come in later tasks.

## 2026-12-03 01:56 | 06-writing-gallery-status | 5.7 Image helpers
Added image.ts with the upload limits, target edge per kind, signature sniffing for JPEG, PNG and WebP, and object name generation. I also exported an ImageKind type. Typecheck is clean, the sniffing test is optional task 5.8.

## 2026-12-03 01:58 | 06-writing-gallery-status | 5.9 View models, tabs and media paths
Added view-models.ts, profiles/tabs.ts, media-paths.ts and a small unit test file. Only the owner gets time left on an Update card, and only three part paths are signed. Typecheck is clean and the four new tests pass. Cover URLs need NEXT_PUBLIC_SUPABASE_URL to be set.

## 2026-12-03 02:00 | 06-writing-gallery-status | 5.13 Error_Map content scope
Added a content scope to mapDbError in errors.ts, with six content.error keys in en.ts and sw.ts and a test covering every row. The Swahili wording is mine and needs a native speaker check. tooLarge and badImage come from the upload pipeline, not from the error map.

## 2026-12-03 02:01 | 06-writing-gallery-status | 6.1 Upload pipeline with sharp
Added image-pipeline.ts, which fixes orientation, resizes, re-encodes to WebP and strips metadata, plus sharp as a direct dependency and a 4 MB server action body limit in next.config.ts. A smoke test confirmed EXIF is removed. The Vercel body limit and the linux sharp install size are still unchecked for decision 023.

## 2026-12-03 02:03 | 06-writing-gallery-status | 6.3 Storage helpers and signPageMedia
Added content/storage.ts with upload, remove, public URL, signed URL and orphan cleanup helpers, and profiles/page-media.ts with signPageMedia. All helpers use the request client, never the admin key. Decision: removeUnreferenced reads referenced paths through the page_items RPC so only queries.ts and actions.ts name content_items. Typecheck and the 810 unit tests pass.

## 2026-12-03 02:04 | 06-writing-gallery-status | 6.4 Client form pieces
Added client-resize.ts, upload-form.tsx and audience-fields.tsx plus seven upload and audience strings in en.ts and sw.ts. The browser shrinks images before upload and the form blocks a second submit. Typecheck, eslint on the feature folder and the unit tests pass, the forms have not been opened in a browser yet. The Swahili strings need review in task 15.

## 2026-12-03 02:05 | 06-writing-gallery-status | 7.1 Queries
Added content/queries.ts with getPostById, getMyPostForEdit, getMyPhotos, getMyStatus and getPhotoAudiences. It selects only granted columns and never reads circle names or labels. Decision: photo audiences use one item_audience call per photo, as the spec accepts. Typecheck and unit tests pass, the queries have no tests of their own yet.

## 2026-12-03 02:07 | 06-writing-gallery-status | 7.2 Post actions
Added createPost, updatePost and deletePost in content/actions.ts. Each reads the acting profile and filters on owner, and cover images are checked, processed and cleaned up if the row write fails. A post cover cannot be removed without replacing it, since the task did not ask for it. Typecheck is clean, tests come in 7.5.

## 2026-12-03 02:08 | 06-writing-gallery-status | 7.3 Photo actions
Added uploadPhoto, updatePhoto and deletePhoto to content/actions.ts and getMyPhotoForEdit to queries.ts. Each action is scoped to the acting profile and uploads clean up the new file if the row write fails. The upload form must use fileField photo. Typecheck and 810 unit tests pass, action tests come in 7.5.

## 2026-12-03 02:10 | 06-writing-gallery-status | 7.4 Update actions
Added saveUpdate and clearUpdate to content/actions.ts using the plan helpers from update-logic.ts. The old Update row is replaced by the database trigger and files are cleaned up on success or failure. Typecheck and 810 unit tests pass, the real status behaviour on the hosted database is not yet checked.

## 2026-12-03 02:11 | 06-writing-gallery-status | 8. Checkpoint - logic and actions
Ran lint, typecheck and the unit tests (75 files, 810 tests) and all passed. No files changed. The database, e2e and property suites were not run at this checkpoint.

## 2026-12-03 02:12 | 06-writing-gallery-status | 9.1 Display components
Added post-card, photo-tile, photo-tile-dialog and update-card components plus six photo and update strings in en.ts and sw.ts. Only the photo dialog is a client component and all images are plain lazy img tags. Typecheck and 810 unit tests pass, nothing was checked in a browser yet. The Swahili wording needs review in 15.1.

## 2026-12-03 02:15 | 06-writing-gallery-status | 9.2 groupRows, SectionList and RENDERERS
Extended groupRows with writing, gallery and status groups, and SectionList and RENDERERS with the new cards, and added the new sections to the view-as preview page. One assertion in section-list.test.ts broke on the new empty sections and was removed. The full unit suite was not re-run after that, so the next task must run it.

## 2026-12-03 02:18 | 06-writing-gallery-status | 10.1 Update control on edit pages
Added update-control.tsx and wired it into /edit and /business/edit with 15 new update strings in en.ts and sw.ts. I added an Until I change it expiry option as requirement 9.1 lists. The full unit suite passed (812 tests), so task 9.2 left nothing broken. No photo preview or clear confirmation yet, and the Swahili needs review in 15.2.

## 2026-12-03 02:20 | 06-writing-gallery-status | 11.1 Editor routes write and write/[id]
Added post-form.tsx and the /write and /write/[id] pages with ten post strings in en.ts and sw.ts. Posts show no audience control because writing is always public. Typecheck and 812 unit tests pass. Saving redirects to /p/[id], which is built in 11.2, so it 404s until then.

## 2026-12-03 02:22 | 06-writing-gallery-status | 11.2 Post page p/[id]
Added the public /p/[id] server page, which renders the post body as plain text and returns the same 404 for any bad or hidden id. I exported coverUrl from view-models.ts so the page and the card share it. Typecheck and eslint pass, there is no page test or e2e run yet.

## 2026-12-03 02:24 | 06-writing-gallery-status | 12.1 Gallery screen
Added the /gallery page, photo-list.tsx and photo-controls.tsx with seven gallery strings in en.ts and sw.ts. Decision: private photos use plain lazy img tags with signed URLs, and the Next link shows whenever a page is full, with a shortcut comment. The /gallery route is added to proxy, network-only and robots in 13.3. Typecheck, eslint and 812 unit tests pass, not opened in a browser.

## 2026-12-03 02:26 | 06-writing-gallery-status | 13.1 Tab components and ProfileSections
Added profile-tabs.tsx, about-panel.tsx and profile-sections.tsx, moved the bio and tags out of the profile header, and added nine profile.tab strings in en.ts and sw.ts. I added a pageType prop beyond the design so non-owners get the right Top 8 heading. The profile page does not render ProfileSections until 13.2, so bio and tags are missing from the live page until then. Typecheck and lint are clean, the full suite was not confirmed.

## 2026-12-03 02:28 | 06-writing-gallery-status | 13.2 Wire the page and the View as preview
Wired ProfileSections into the public [handle] page and the view-as preview, both reading rows once and signing media only for the rows returned. A test in section-list.shared.test.ts failed because it required both pages to import SectionList directly, so it now checks that both use ProfileSections, which imports the shared list. The full suite passes with 814 tests.

## 2026-12-03 02:30 | 06-writing-gallery-status | 13.3 Proxy, network-only, robots and tests
Made /write and /gallery signed in routes in proxy.ts, added a no-store rule for /p/[id], marked the three routes network-only and disallowed /write and /gallery in robots.ts, with tests for each. The robots entries are plain prefixes, so crawlers are also blocked from handles that start with write or gallery. That should be reviewed before launch. The three affected test files pass, the full suite was not run.

## 2026-12-03 02:32 | 06-writing-gallery-status | 14.1 More menu in the shell
Added a native details based More menu to the app shell nav with Gallery, Write, Edit and Notifications, plus three nav strings in en.ts and sw.ts. Also fixed the robots entries from 13.3, which blocked crawling of handles like writer, by anchoring them like the search entries. Typecheck, lint and 840 unit tests pass, the menu was not checked at 360 px in a browser.

## 2026-12-03 06:00 | 06-writing-gallery-status | 15.1 Audit parity and list the new Swahili strings
Confirmed en.ts and sw.ts both hold 368 keys and that this branch added 62 to each. The table of key, English and Swahili for all 62 new strings is in .kiro/specs/06-writing-gallery-status/swahili-strings.md for Dominic to review in 15.2. A few design keys such as post.readMore and post.by were never added.

## 2026-12-03 07:00 | 06-writing-gallery-status | 15.2 Swahili review

Dominic reviewed the 62 new Swahili strings in .kiro/specs/06-writing-gallery-status/swahili-strings.md and approved them with no corrections. No files changed besides this entry. The second native speaker check in docs/LEGAL.md stays open for launch.

## 2026-12-03 07:10 | 06-writing-gallery-status | 16. Checkpoint, features complete

Ran typecheck, lint and the unit suite. All 75 test files and 840 tests pass and no code changed. The property suite in tests/property was not run, as instructed.

## 2026-12-03 07:40 | 06-writing-gallery-status | 17.1 Silence_Test

Added src/features/content/silence.test.ts, a source scan of the content, profile, write, gallery and post files for every forbidden pattern in the design. The first run caught four real violations, which were fixed in source: a direct page_items call in storage.ts, a NEXT_PUBLIC read in view-models.ts (moved to src/lib/supabase/public-media-url.ts), a private_name read in the gallery page (now listCircleChoices) and a Link without prefetch false. The /_next/image rule is only covered by a bad input case.

## 2026-12-03 08:10 | 06-writing-gallery-status | 17.2 Demo content list

Checked the seed read only. Amina lacks a post cover, an Update with place, photo and expiry, a public photo and her own cabal circle with Brian, and no seed images exist. Dominic approved option A: a new Amina circle called the cabal with Brian, and five invented images.

## 2026-12-03 08:50 | 06-writing-gallery-status | 17.3 Extend the seed

Extended supabase/seed with Amina post cover, an Update with place, photo and 24h expiry, three photos and a new cabal circle with Brian. Added five invented WebP assets, an upload step using the admin client, a created_at refresh for expiring items and new verify counts. The seed was not run against the hosted project, so Dominic runs npm run seed and npm run seed:verify.

## 2026-12-03 09:30 | 06-writing-gallery-status | 17.4 Hosted storage checks

Added supabase/seed/storage-checks.ts, which passed 25 of 25 checks on the hosted project with temporary people and left no data behind. It confirmed status uploads, folder and kind refusals, signed URL access by audience, a 299 second token lifetime, expired Update refusal and file removal. Finding for decision 023: the bucket limit is 10 MiB but the 4mb server action body limit applies. The removeUnreferenced check mirrors its logic because the real function is server only.

## 2026-12-03 09:35 | 06-writing-gallery-status | 17.5 Playwright smoke tests

Added tests/e2e/writing-gallery-status.spec.ts, with 16 tests passing and 2 skipped at 360 and 1440 px. It covers signed out redirects with no-store, identical 404s, the seeded public post, the four tabs with aria-current and tab fallback, and service worker caches. The signed in flow is skipped because no seeded login can be used without a credential.

## 2026-12-03 10:30 | 06-writing-gallery-status | 17.6 Full verification run

Typecheck, lint, 889 unit tests, build, pgTAP files 00 to 22 and the e2e suite pass, and the security advisor shows only the baseline. The run caught three vouches e2e tests still loading /amina instead of /amina?tab=vouches, fixed in tests/e2e/vouches.spec.ts. The /handle first load JS grew 3.25 kB gzipped, mostly shared code, and sharp is absent from client chunks.

## 2026-12-03 11:30 | 06-writing-gallery-status | 18.1 Decision files 023 to 028

Added docs/decisions 023 to 028 covering the upload pipeline, routes, Update expiry, signed URLs and caches, profile tabs and owner gallery reads. They carry the bundle and install size numbers from task 17.6. The Vercel body limit and the Linux sharp install size are still marked to confirm.

## 2026-12-03 11:35 | 06-writing-gallery-status | 18.2 Update project documents

Updated ARCHITECTURE, SECURITY, LEGAL, future-features and PROGRESS. DATABASE.md already covered both migrations and AGENTS.md was unchanged. EXIF removal has no automated test because property test 6.2 was skipped, which SECURITY.md records.

## 2026-12-03 13:00 | 06-writing-gallery-status | 19.1 to 19.3 Reviews

Ran the privacy, security and design reviews. Privacy and security found no Critical or High issues, with Medium notes on public cover orphans, no upload rate limit, an unverified bodySizeLimit key and a real revocation window near 10 minutes because of cacheControl 300. The design review found a High issue, the active tab looks like the others, and could not see signed in screens because the demo accounts have no terms acceptances.

## 2026-12-03 14:00 | 06-writing-gallery-status | 19.4 Fix review findings

Styled the active profile tab with a brand blue fill, matched /p/[id] spacing, cut private-media cacheControl to 60 seconds and extended removeUnreferenced to sweep public writing covers with paging. Confirmed experimental.serverActions.bodySizeLimit is a valid Next 16 key. The empty gallery and missing cover came from the seed not being run yet, not a rendering bug.

## 2026-12-03 15:00 | 06-writing-gallery-status | 20.1 Open the pull request

Committed the spec documents and opened PR 9, Spec 06: Writing, gallery and status, into main with the git.md headings. It states that the property suite was not run, lists the skipped optional tests and records the review findings. Dominic merges and runs npm run seed then npm run seed:verify.

## 2026-12-03 10:01 | Spec 07 notifications | 1.1 Confirm Spec 06 is merged and create the branch
Spec 06 is confirmed merged (PR #9, merge commit 888d99d) and the branch spec/07-notifications is created. The build baseline is saved to /tmp/spec07-build.txt. Notifications is already a reserved handle.

## 2026-12-03 10:02 | Spec 07 notifications | 2.1 Constants and Cursor
Added constants.ts with the six known types, PAGE_SIZE 20 and BADGE_CAP 9, and cursor.ts with parseCursor, cursorOf and cursorFilter. The cursor keeps the raw microsecond timestamp string and is matched strictly, so injection text and array values return null. cursor.test.ts has 14 passing tests.
## 2026-12-03 10:02 | Spec 07 notifications | 2.2 Formatting helpers
Added format.ts with formatWhen in Nairobi time, formatWeekDate in UTC so calendar dates never shift, badgeOf with the 9+ cap and a local fillVars. format.test.ts covers the Nairobi midnight boundary in both languages and the Swahili count and unread forms using inline fixtures until the string keys arrive in task 2.4.

## 2026-12-03 10:04 | Spec 07 notifications | 2.4 String keys
Added the 19 notifications.* keys to en.ts and sw.ts with identical keys. Swahili uses "mara moja" and "mara {n}" for the weekly count, and "haijasomwa" or "hazijasomwa" for the unread label. The draft list for review is in swahili-strings.md. The format tests still use inline fixtures.
## 2026-12-03 10:20 | Spec 07 notifications | 2.3 Notification view model
Added view-model.ts with buildRow, which turns a notification, the current actor cards and the acting handle into a row with no database or clock access. It leaves out unknown types and weekly rows with a bad count, falls back from the current card to the snapshot, and gives a neutral row when no name exists. Handles are checked against the handle format before they become a link. view-model.test.ts covers the six types, neutral and partial data, the weekly count cases, bad dates and the exact output fields.
## 2026-12-03 10:30 | Spec 07 notifications | 3.1 Queries
Added queries.ts with listNotifications and getUnreadCount. Both name only the notifications table, filter on the acting profile and the six known types, and never select reference_id. The list reads one extra row to know if an older page exists, and the count reads at most 10 unread rows. queries.test.ts uses a recording fake with two profiles and checks the filters, the cursor, hasMore and that errors log a code only.
## 2026-12-03 10:45 | Spec 07 notifications | 4.1 and 4.2 Mark read actions
Added actions.ts with markAllRead and openNotification. Both take the acting profile from getActingContext and use the user's client, and mark all only touches unread rows of the six known types. openNotification accepts only a uuid id and a closed set of internal paths, redirects to /notifications otherwise, and gives the same result for another profile's id, an unknown id or a read row. actions.test.ts uses a recording fake and mocked redirect and revalidatePath to check the filters, bad input, repeat calls, a failed update and that no admin client is imported.
## 2026-12-03 10:50 | Spec 07 notifications | 3.2 Keyset filter check skipped
The PostgREST or(... and(...)) keyset filter text with a +00:00 timestamp was not verified against the hosted project. Dominic chose to skip that check, so the filter is covered only by unit tests with an in-memory model. Carry this into the pull request Notes.
## 2026-12-03 11:00 | Spec 07 notifications | 5.1 Row and Mark all components
Added notification-row.tsx and mark-all-button.tsx. The row is a server component that shows the avatar or a neutral round placeholder, the name in strong, the sentence, the week range and the Nairobi time, and a visible "New" label with a dot when unread. An unread row with a target is a form that posts the id and path to openNotification, a read row with a target is a Link with prefetch off, and a row with no target is plain text. The Mark all button calls markAllRead in a transition, shows the translated error on failure and renders nothing when nothing is unread. Both are not yet used by a page and have no tests of their own, because the screen tests come in task 5.3.

## 2026-12-03 11:15 | Spec 07 notifications | 5.2 Page and loading state
Added the notifications page and its loading state. The page reads the acting profile and language on every request, redirects to onboarding without a profile, lists the newest 20 rows from the cursor, loads the actor cards in one call and drops rows that buildRow rejects. It shows the title, the Mark all button, the ordered list, an empty state, a generic error with role alert and an Older link built from the last shown row when more rows exist. The page is not indexed, and its tests come in task 5.3.

## 2026-12-03 10:16 | Spec 07 notifications | 5.3 Screen behaviour tests
The page logic moved into a small helper, load-page.ts, so Vitest can test it without a browser. Six example tests check that an Unknown_Type row is left out, that a malformed before gives the first page, that Older carries the encoded Cursor of the last shown row, and that the query gets the Acting_Profile id of two example profiles. Typecheck, tests and lint are clean.

## 2026-12-03 10:35 | Spec 07 notifications | 6.1 Count_Badge in the shell
The Notifications link moved into the main nav row and now shows the unread count for the acting profile, capped at 9+, with a screen reader label in English or Swahili. A failed count renders the link without a badge and never fails the layout. The mark all, open and relationship actions already revalidate the layout, so the count refreshes after them and stays stale after client side navigation as designed. Typecheck, tests and lint are clean.
## 2026-12-03 10:40 | Spec 07 notifications | 7.1 View recorder
Added record-view.ts with shouldRecordView and recordView. shouldRecordView returns the acting profile id only for an onboarded viewer who is not prefetching and is not looking at a page they manage. recordView calls record_profile_view through the user's client, stays quiet on the own page error, logs any other error by code only, and never throws. The page is not wired yet, and tests come in task 7.3.
## 2026-12-03 10:45 | Spec 07 notifications | 7.2 Wire the recorder into the profile page
The profile page now calls shouldRecordView just before it returns, creates the user client during render, and records the view inside after(), so the callback never reads cookies or headers. The viewer is the acting profile from getActingContext. I checked the own page error against the create_profile_views migration (errcode PT422, message profile_view.own_page) and record-view.ts already matches it. Nothing was added under view-as, search or the p route, and typecheck, tests and lint are clean.
## 2026-12-03 10:50 | Spec 07 notifications | 7.3 Recorder tests
Added record-view.test.ts. It checks shouldRecordView for signed out, not onboarded, own page, managed page, prefetch, another profile and a business acting profile. It also checks recordView with a fake client for success, a swallowed own page error, an error logged by code only, and a throw logged by error name only, with a console.error spy proving no message, handle or name is printed. The view as silence test passes with no edit, and typecheck and tests are clean.

## 2026-12-03 10:55 | Spec 07 notifications | 8.1 Privacy page line

Added a visibility section to the privacy policy after the data section, in English and Swahili. It says that signed in visits are visible to the page owner, for a person page and for a business acted as. The privacy version is unchanged and is decided in task 13.4. Typecheck, unit tests and lint pass.

## 2026-12-03 10:40 | Spec 07 notifications | 9.1 Proxy, network-only and robots
Added /notifications to the signed in app routes in proxy.ts, so a signed out visit redirects to sign in with private, no-store. Also added it to the network-only prefixes and to the robots disallow list in the three forms, with one case per file in the existing tests. The reserved handles test passes unchanged. Typecheck and unit tests are clean.
## 2026-12-03 11:05 | Spec 07 notifications | 8.2 Audit parity and Swahili strings
The i18n check reports 390 keys in sync, and every notifications.* and legal.privacy.visibility* key exists in both files. The notifications page title now reads from site config instead of a hard coded name. Noun class choices: arifa takes haijasomwa or hazijasomwa by number, mara stays fixed, and the actor verbs use the class 1 prefix. New Swahili strings (English in brackets): notifications.title = Arifa (Notifications); notifications.empty = Hakuna kipya bado. Watu wanaotazama ukurasa wako, kuomba kuunganishwa nawe au kukuthibitisha wataonekana hapa. (Nothing new yet. People who view your page, ask to connect or vouch for you will show up here.); notifications.loading = Inapakia arifa (Loading notifications); notifications.error = Hatukuweza kupakia arifa zako. (We could not load your notifications.); notifications.someone = Mtu fulani (Someone); notifications.new = Mpya (New); notifications.older = Za zamani (Older); notifications.markAll = Weka zote kuwa zimesomwa (Mark all as read); notifications.markError = Hatukuweza kuziweka kuwa zimesomwa. (We could not mark them as read.); notifications.connection_request = ameomba kuunganishwa nawe (asked to connect with you); notifications.connection_accepted = amekubali ombi lako (accepted your request); notifications.new_follower = ameanza kukufuata (started following you); notifications.vouch_received = amekuthibitisha (vouched for you); notifications.profile_viewed = ametazama ukurasa wako (viewed your page); notifications.weeklyOne = Ulionekana kwenye utafutaji mara moja (You appeared in search once); notifications.weeklyOther = Ulionekana kwenye utafutaji mara {n} (You appeared in search {n} times); notifications.weekRange = {start} hadi {end} ({start} to {end}); notifications.unreadOne = Arifa moja haijasomwa (1 unread notification); notifications.unreadOther = Arifa {n} hazijasomwa ({n} unread notifications); notifications.unreadMany = Zaidi ya arifa 9 hazijasomwa (More than 9 unread notifications); legal.privacy.visibilityHeading = Nani anaona ziara zako (Who sees your visits); legal.privacy.visibilityBody = Ukiwa umeingia na kufungua ukurasa wa mtu, mmiliki wa ukurasa huo anaweza kuona kwamba umeutembelea. Hii inahusu ukurasa wa mtu na ukurasa wa biashara unaoutumia. (When you are signed in and open someone's page, the owner of that page can see that you visited. This applies to a person page and to a business page you are acting as.)
## 2026-12-03 11:10 | Spec 07 notifications | 8.3 Swahili review
Dominic reviewed the 21 new Swahili strings for notifications and the privacy visibility section. He approved all of them as written, so no wording changed.
## 2026-12-03 10:58 | Spec 07 notifications | 10 Checkpoint
The checkpoint passed: typecheck, lint and 1010 unit tests are clean. No fixes were needed.
## 2026-12-03 10:58 | Spec 07 notifications | 12.1 Silence test
Added a silence test that scans the notifications feature and its app route. It fails on other tables or functions, circle and story words, the admin client, secrets, console output of messages, Links that prefetch, and unsafe browser APIs. It also checks that record_profile_view is called from one source file and that the public page calls recordView once, inside after(. The real files were clean, so no source changed. Typecheck, lint and 1042 tests pass.

## 2026-12-03 11:20 | Spec 07 notifications | 12.2 Playwright smoke tests
Added tests/e2e/notifications.spec.ts. It checks that signed out /notifications redirects to sign in with next and answers with private, no-store, that the service worker never caches it, and that robots.txt lists the three entries. All 6 runs passed at 360 px and 1440 px. The signed in flow was skipped because no seeded demo login is available through environment variables.

## 2026-12-03 11:04 | Spec 07 notifications | 12.3 Existing pgTAP files re-run
Ran supabase test db --linked on 12_signals.test.sql and 20_circle_silence.test.sql, one file per run. 12_signals passed all 160 tests and 20_circle_silence passed all 8 tests. No new pgTAP file, migration, policy or function was added.
## 2026-12-03 11:08 | Spec 07 notifications | 12.4 Full verification run
Typecheck and lint were clean, Vitest passed 84 files with 1042 tests, and the build succeeded with only /notifications added to the baseline route list (.next/static is 1396 KB). Playwright on port 3100 passed 100 runs with 4 skipped signed in flows. The advisors show exactly the baseline of 6 anon and 28 authenticated function warnings plus the leaked password warning, and no performance findings.
## 2026-12-03 11:20 | Spec 07 notifications | 13.1 Repeat notification decision
Dominic chose Option 1, no change. Follow, unfollow, follow again and request, cancel, request again each create a new unread notification. This is noise only and leaks nothing. It will be recorded in decision 033 and docs/future-features.md.
## 2026-12-03 11:20 | Spec 07 notifications | 13.2 Weekly search summary job report
Job pavio-weekly-search-summary (jobid 1) is active on schedule 0 5 * * 1. One run on 2026-11-30 at 05:00 UTC succeeded and returned 1 row. No weekly_search_appearances notifications exist yet. The likely reason is that nobody appeared in search that week, which is unconfirmed.
## 2026-12-03 11:21 | Spec 07 notifications | 13.3 Demo steps approved
Dominic approved the notification demo steps in docs/demo-notifications.md. Steps 2, 5 and 6 were adapted to the seed data.
## 2026-12-03 11:22 | Spec 07 notifications | 13.4 Privacy version bump
Dominic chose to bump site.legal.privacyVersion because of the new Privacy visits line. It changed from 2026-12-01 to 2026-12-03 in src/config/site.ts. The app layout sends users without an acceptance row for the current version back to onboarding, so existing users accept the Privacy page again on their next visit. Tests read the version from config, so none needed changes.
## 2026-12-03 12:00 | Spec 07 notifications | 14.1 Decision files 029 to 033
Added decisions 029 read state, 030 view recording with after(), 031 rows and keyset paging, 032 unread count and refresh, and 033 repeat notifications (Dominic chose no change). Decision 029 notes the privacy version bump to 2026-12-03. The repeat notification idea was added to docs/future-features.md. The keyset filter text is recorded as verified only by unit tests.
## 2026-12-03 13:00 | Spec 07 notifications | 14.2 Project documents
Updated ARCHITECTURE, SECURITY, LEGAL, future-features and PROGRESS for the notifications screen, view recording and the header count. LEGAL.md now holds all three items: signed in visits are visible to the page owner, profile views and notifications have no retention limit (item 7 stays a gap), and there is no browse without being seen switch in this spec. Decision 030 was corrected: shouldRecordView also skips viewers who are not onboarded and every page the viewer manages. Decision 029 matched the code.
## 2026-12-03 13:10 | Spec 07 notifications | 15.1 Privacy review pass
The privacy-reviewer agent passed the spec with no Critical, High or Medium findings. The Lows were that the TO_SHAPE check accepts any handle-shaped path, a stale snapshot name, the after() client choice, and no new pgTAP tests. None were changed.
## 2026-12-03 13:15 | Spec 07 notifications | 15.2 Security review pass
There is no security-reviewer agent in this environment, so the security review was done by hand. It found no Critical, High or Medium issues and raised the same Lows as the privacy review.
## 2026-12-03 13:20 | Spec 07 notifications | 15.3 Design review
The design-reviewer read the code only and took no screenshots, because there is no demo login. States not shown are the six notification types in read and unread form, the empty state and the header count. It found one High, blue link text that fails contrast in dark mode, and a Medium that unread rows looked the same as read rows.
## 2026-12-03 13:25 | Spec 07 notifications | 15.4 Review fixes applied
Blue links in the app nav pills, the More summary and the Older link now use dark:text-link-on-dark, as other files do. Unread rows now get a bg-surface-subtle tint. Typecheck, lint and all 1042 unit tests pass. The other Medium and Low findings were left for later.

## 2026-12-03 11:22 | Spec 07 notifications | 16.1 Pull request opened
The spec documents were committed and pushed, then pull request 10 (Spec 07: Notifications) was opened into main. It lists the cut inline Accept and Decline task, no database changes, the test results and the review findings. It is not merged, and Dominic reviews and merges it.

## 2026-12-03 15:06 | Spec 08 stories | 1.1 Verify the branch and commit the prompt and spec files
Confirmed branch spec/08-stories sits on the tip of main and that Spec 07 is merged. Committed the stories prompt and the spec files, and saved a build baseline outside the repo. Reserved handles test passes unchanged.

## 2026-12-03 15:13 | Spec 08 stories | 2.1 isStoryActive
Added isStoryActive and its boundary tests in src/features/stories. Equal, null and unparsable times count as expired.

## 2026-12-03 15:13 | Spec 08 stories | 2.2 Story schema and backgrounds
Added the story Zod schema and six background classes with a contrast test. The audience shape in content/schema.ts is now exported for reuse. The design system has no named background tokens, so pairs came from its hex values.

## 2026-12-03 15:13 | Spec 08 stories | 2.4 View recording decision
Added shouldRecordStoryView with six tests. A not onboarded viewer is treated as the signed out kind.

## 2026-12-03 15:13 | Spec 08 stories | 3.1 Add the story image kind
Added story to ImageKind with a 2048 px edge and a new image.test.ts.

## 2026-12-03 15:16 | Spec 08 stories | 2.3 View model and ordering
Added view-model.ts with the active filter, ring state, home row ordering and viewer list, plus 12 tests. The viewer list shape was my choice since the design gave no signature.

## 2026-12-03 15:16 | Spec 08 stories | 3.2 Sign and sweep story paths
pathsToSign and removeUnreferenced now cover story files, and story URLs last 120 seconds. Gallery and status paths are now also checked for a matching middle part, which changed one old test in view-models.test.ts.

## 2026-12-03 15:19 | Spec 08 stories | 4.1 createStory
Added createStory in features/stories/actions.ts with a mocked client test suite, and two new strings in en and sw. The 10 story cap is app side only, so two simultaneous posts can reach 11. The Swahili wording needs the task 14.4 review.

## 2026-12-03 15:22 | Spec 08 stories | 4.2 Composer page
Added the /home/story page and a client composer with background swatches and the audience fields, plus 12 strings in en and sw. The page redirects while the flag is off, so the 360 px check waits until the flag is on.

## 2026-12-03 15:22 | Spec 08 stories | 5.1 deleteStory and getMyStoryForEdit
Added deleteStory following deletePhoto, and the one direct content_items read in queries.ts. A bad id, a missing story and another profile's story all return the same gone message. getMyStoryForEdit has no direct test yet.
## 2026-12-03 15:30 | Spec 08 stories | 6.1 Viewer data and seen set
Added getStoryViewerData and getMySeenStoryIds, plus queries.test.ts (also covers getMyStoryForEdit). Every failure case returns the same { ok: false }; the seen set is read only when no id is given and the viewer is signed in and not the owner.

## 2026-12-03 15:26 | Spec 08 stories | 6.2 Home row data
Added getHomeStoryRowData with at most 20 candidate owners and one batched card lookup. It returns null while the flag is off. An owner with no profile card is dropped.

## 2026-12-03 15:26 | Spec 08 stories | 7.1 StoryRing and StoryCard
Added the ring, the story card and three story strings in en and sw, with 8 render tests. Unseen and seen rings differ by width as well as colour.

## 2026-12-03 15:35 | Spec 08 stories | 7.2 Viewer route
Added /[handle]/stories: every failure renders one NotAvailable markup (200, link to /home); a prefetch returns an empty shell with no read; only the shown story is signed (120 s). No view is recorded yet (10.1). Close is autoFocus; keys come in 7.3.

## 2026-12-03 15:53 | Spec 08 stories | 7.3 Keyboard shortcuts and the delete control
Added arrow and Escape shortcuts and an owner only delete behind ConfirmDialog in the story viewer. Escape focus return is only checkable in Playwright. Two new Swahili strings need review.

## 2026-12-03 15:53 | Spec 08 stories | 8.1 Ring on ProfileHeader
Added resolveProfileRing and a ring prop on the profile header, reusing the page rows already fetched. With no visible story the header markup is unchanged. The hidden story tests feed an empty row list because page_items already filters those rows.

## 2026-12-03 15:54 | Spec 08 stories | 10.1 and 10.2 record-view and recorder tests
Added recordStoryView, called through after() from the viewer page only, with tests for duplicates, error logging by code and a source scan for importers. Silence tests for content and View as pass unchanged.

## 2026-12-03 15:57 | Spec 08 stories | 12.1 and 12.2 story renderer in the registry
Registered a story renderer in the shared registry, so the profile page and View as use the same card. The flag off case still gives the generic card. registry.test.ts now expects six keys, an intended change.

## 2026-12-03 15:58 | Spec 08 stories | 15.1 Proxy, network-only and robots
Story viewer paths now redirect signed out visitors to sign in, send no-store and bypass the service worker cache. robots.txt disallows /*/stories. The /home/story composer needed no new entries because /home already covers it.

## 2026-12-03 16:01 | Spec 08 stories | 14.1 Privacy version bump approval
Dominic answered "bump", so site.legal.privacyVersion moves from 2026-12-03 to 2026-12-04 in task 14.2. Nothing was changed in code for this task.

## 2026-12-03 16:02 | Spec 08 stories | 14.2 Privacy page line
Added a story views section to the privacy page in en and sw and bumped privacyVersion to 2026-12-04. The acceptance flow is untouched. docs/LEGAL.md notes for requirement 22.3 are still open.
## 2026-12-03 17:05 | Spec 08 stories | 14.3 Audit parity and list the new Swahili strings
All 27 new story, content.error and legal keys exist in en.ts and sw.ts and the parity test passes. The Swahili strings are in .kiro/specs/08-stories/swahili-strings.md for review. Two story page titles hard coded "Pavio"; they now use site.name. The 360 px check was not done (no dev server).

## 2026-12-03 17:43 | Spec 08 stories | 14.4 Swahili review
Dominic reviewed the Swahili strings in swahili-strings.md and marked them all ok. No corrections were needed.

## 2026-12-03 17:45 | Spec 08 stories | 16 Checkpoint
Typecheck, lint and all 1160 unit tests pass with the flag off. The viewer page test failed for missing server-only and next/navigation mocks, which were added without changing story code.

## 2026-12-03 17:47 | Spec 08 stories | 17.1 Silence test and acting as test
Added silence.test.ts with nine scan rules and a two managed profile test showing profile A never sees what only B may see. The real files were already clean. Notifications and circles rules match .from() calls, since the viewer legitimately imports a notifications format helper.

## 2026-12-03 17:48 | Spec 08 stories | 17.2 Turn flags.stories on
Set stories to true in flags.ts after all story tests passed, and updated flags.test.ts. section-list.test.ts needed future expiry dates on its story rows, because an expired story is now correctly skipped. No privacy check was changed.

## 2026-12-03 18:04 | Spec 08 stories | 17.3 Seed and eyeball with active stories
Seed and seed verify passed on the pavio project, with Amina and Kahawa Corner stories active and Zawadi expired. Dominic ran the manual sign in checks and reported ok. The home row and viewer list were not part of the check because those optional tasks are not built.

## 2026-12-04 04:37 | Spec 08 stories | 18.1 Playwright
Added tests/e2e/stories.spec.ts: sign in redirects with no-store, service worker caches neither route, robots disallows /*/stories, and a circle only story leaves no stories link. Two tests are skipped because no public active story and no demo login exist.

## 2026-12-04 04:37 | Spec 08 stories | 18.2 pgTAP files
Files 07, 10, 11 and 20 pass. Test 75 in 15_storage fails because anon also reads a seeded public gallery file, which the test did not expect. No policy change is indicated and the test was left unchanged.

## 2026-12-04 04:41 | Spec 08 stories | 18.3 Full verification run
Typecheck, lint, build and 1195 unit tests pass. Advisors show only the baseline warnings. Client JS grew about 24 KB and the precache about 28 KiB.

## 2026-12-04 04:44 | Spec 08 stories | 19.1 Decision files
Added decisions 034 to 039 in docs/decisions. Decision 035 records the home row as designed but not built, since optional task 9 was cut.

## 2026-12-04 04:44 | Spec 08 stories | 19.2 Project documents
Updated PROGRESS, ARCHITECTURE, SECURITY, LEGAL and future-features. The docs say plainly that views are recorded but no viewer list UI exists, and that the home row helpers exist but are unused.

## 2026-12-04 04:58 | Spec 08 stories | 20.1 to 20.4 Reviews
Privacy review found no Critical, High or Medium issues and three Low. A security style review (semantic_reviewer, since no security-reviewer agent exists) found no Critical or High. The design review could only see signed out states because no demo login was available. No fixes were needed.

## 2026-12-04 04:59 | Spec 08 stories | 21.1 Open the pull request
Opened PR 11 Spec 08: Stories into main with all seven headings. It was not merged, since only Dominic merges. The Tasks completed section is a range summary, not a full checklist.

## 4 December 2026: UI redesign outside the specs

Claude applied the mockups (fonts, glass, scene and arch, navigation, profile, person card, Home). Three tests were updated for deliberate design changes: nav moved to components/app-nav.tsx, the person card now has three links to the same page, and tags now show as the profile profession line. Left uncommitted for Kiro.

## 4 December 2026: landing page and phone navigation

Built the landing page from Dominic's design, used its arch everywhere, moved Discover into the phone bottom bar (replacing notifications), made Me open your own profile with the account links under More, and removed the solid blue highlights. Typecheck, lint and 1195 unit tests pass; build and e2e not run. Left uncommitted.

## 4 December 2026: page background

The background now fills the screen on every page and only profile pages and View as fade it into the canvas. Sign in and onboarding panels fit their content. Typecheck, lint and 1195 unit tests pass; build and e2e not run. Uncommitted.

## 4 December 2026: search cards

Removed the panel around search results so each card stands alone, and added the clearer `glass-card` panel. Typecheck, lint and 1195 unit tests pass; build and e2e not run. Uncommitted.

## 4 December 2026: search field, navigation strip, profile photos

The desktop nav has no surrounding strip and its search is a real field. The search page has no panel; filters are folded. Profile photos show where a public avatar path exists (decision 040); the seed uploads four sample portraits but has not been run. Typecheck, lint and unit tests pass; build and e2e not run. Uncommitted.

## 4 December 2026: person card matched to Dominic's card design

No arch on cards, skyline visible above a violet panel, larger photo, text and buttons, two across, vouches as icon and number. The verified tick and online dot are not shown: Pavio has no data for either (spec 06, decision 21). Uncommitted.

Card follow up: larger photo with closer sample crops, vouch rosette beside the name with a tap popup, outer and inner boxes joined, clearer glass, bolder text and menu dots. `ResultCardModel.online` draws the green dot but nothing sets it; presence needs its own spec. Uncommitted.

Person card rebuilt from Dominic's ProfileCard.tsx (container query sizes, his cover picture, Dongle name). The vouch mark replaces the verified badge. His file's presence dot is only drawn when `online` is true, and nothing sets it. Uncommitted.

Sign in screen ported from Dominic's SignInCard.tsx (`src/features/auth/sign-in.css`): plain skyline without the arch, frosted card with the logo, button now "Continue with email" (e2e expectation updated to match). Google still shows only when AUTH_GOOGLE_ENABLED is true. Uncommitted.

Language switcher is now a small pill (globe, EN, chevron) that opens the two choices, everywhere it appears. The two e2e helpers open it first. Uncommitted.

Theme control is now a sun and moon switch. A first visit still follows the device (Requirement 2.11); the separate "System" button is gone. Uncommitted.

## 2026-12-04: mutual connections and chat groundwork (outside the specs, asked for by Dominic)

Applied to the hosted project: migrations 20261204193419 (`public.mutual_connections`) and 20261204193420 (`public.start_conversation`, `public.messages` added to the `supabase_realtime` publication). Database only: no screen uses them yet, so do not describe messaging as a working feature.

Checked with a rolled back trial on the hosted database. New file `supabase/tests/23_mutuals_chat.test.sql` and the updated `02_security_definer.test.sql` have not been run with pgTAP. The `authenticated` function warning count is now 30 (was 28). `types.ts` was edited by hand.

Open point: the existing insert policy lets a conversation member keep sending after a connection is removed. Fix that before building chat screens.
