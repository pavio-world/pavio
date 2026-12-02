# Implementation Plan: 05 Vouches and the Top 8

## Overview

This plan builds the vouch screens and server code on top of the finished Spec 00 vouch functions, on the branch `spec/05-vouches-top8`. It adds exactly two migrations, both approved in principle by Dominic: the reserved handle `vouches`, and a revoke of select on `vouches.updated_at` (the confirmed leak of the hidden flag). The plan commits the brief and the spec files, applies the two migrations (the second only after Dominic's go-ahead in the chat), records the notification and column checks, then builds the pure logic, the strings, the route gates, the queries and actions, the vouch form, the Vouches_Screen, the two section renderers and the shared `SectionList`, the profile page sections, the navigation link and the Search_Trust line. It ends with the silence test, the demo data step, the Playwright tests, the Swahili review, the documents, the final checks, the three reviewers and the pull request.

Implementation language: TypeScript (strict) with Next.js App Router and React for the app; SQL for the two migrations and their pgTAP tests. Component markup tests use `renderToStaticMarkup(createElement(...))` inside `.test.ts` files, because the unit project includes only `src/**/*.test.ts`.

**No property based tests in this spec (Req 29.1).** Add no fast-check test, add no file to `tests/property/`, and never run `npm run test:property` or any file of the Property_Suite. The five correctness properties of the design are checked by example based unit tests over tables of inputs, by the source scan, by the pgTAP test and by Playwright, as named in the tasks. The skipped property runs are recorded in `DEVLOG.md` and the pull request. All tests in this plan are required; no task is marked optional.

Tasks marked **NEEDS DOMINIC** stop for his approval, his decision, his accounts or his merge. At such a task, do only the first step, show Dominic what he must decide, and wait for his answer. Never invent, print or ask for a credential. Never edit `.env` or `.env.local`. Never touch `supabase/seed/` or run a seed without his approval. Never run `supabase db reset --linked`, drop or truncate tables, delete data on a hosted project or touch `pavio-prod`.

Every task ends with the **Close-out** in Notes. A task that touches the database also follows the **Migration_Workflow** in Notes. The two docs commits for `product.md` (vouch default audience) and `docs/LEGAL.md` (pre launch property run) are already done; no task may redo them.

## Tasks

- [x] 1. Branch and commit state
  - [x] 1.1 Confirm the branch and the clean state
    - Run `git branch --show-current` and confirm `spec/05-vouches-top8` (the branch exists; do not create it)
    - Run `git status` and `git log --oneline -5`; confirm the only changes are the untracked `.kiro/specs/05-vouches-top8/` folder and the untracked `docs/kiro-prompts/05-vouches-top8.md`
    - Confirm `.kiro/steering/product.md` already says a vouch defaults to public, and `docs/LEGAL.md` already has the pre launch property run row; do not edit either
    - If anything else is modified or the branch differs, stop and show Dominic `git status`. Never stash, reset or discard
    - _Requirements: 34.1_

  - [x] 1.2 Commit the brief and the spec files, then push
    - Stage `docs/kiro-prompts/05-vouches-top8.md` by path and commit it on its own: `docs(kiro): add spec 05 prompt`
    - Stage `.kiro/specs/05-vouches-top8/` files by path (`requirements.md`, `design.md`, `tasks.md`, `.config.kiro` and `tasks.meta.json` if present) and commit: `docs(kiro): add spec 05 requirements, design and tasks`
    - Run `git push -u origin spec/05-vouches-top8`
    - _Requirements: 34.1, 34.2, 34.7_

  - [x] 1.3 Update PROGRESS.md for the start of the spec
    - Add a "Spec 05, vouches and the Top 8" line to `PROGRESS.md`: branch, two migrations planned (reserved handle, `updated_at` revoke), no property tests, next step task 2
    - Commit: `docs(kiro): log spec 05 task 1`; run `git push`
    - _Requirements: 33.1_

- [x] 2. Reserved handle migration
  - [x] 2.1 Write the migration and the pgTAP test edits
    - Check no profile already has the handle: run `select 1 from public.profiles where handle = 'vouches';` through the Supabase MCP `execute_sql` (read only); if a row comes back, stop and tell Dominic
    - Run `supabase migration new reserve_vouches_handle`; the file holds `insert into public.reserved_handles (word) values ('vouches');` and nothing else, in the form that `src/lib/supabase/reserved-handles.test.ts` parses
    - Edit `supabase/tests/01_schema.test.sql`: add `'vouches'` to the `set_eq` list (34 words) and update the description; the plan stays the same
    - Edit `supabase/tests/17_terms_acceptances.test.sql`: add `'vouches'` to the `unnest(array[...])` list so it is rejected with `PT422 profile.handle_reserved`, and raise the plan from 30 to 31
    - Read `supabase/tests/03_handles_profiles.test.sql` and confirm it pins no reserved word count (design: plan 138, fixed samples); change nothing unless it does
    - Do not apply yet
    - _Requirements: 18.1, 18.7_

  - [x] 2.2 Apply the migration and verify
    - Follow the Migration_Workflow: apply to `pavio` only, then `supabase migration fetch --yes`
    - Run `supabase test db --linked supabase/tests/01_schema.test.sql supabase/tests/17_terms_acceptances.test.sql supabase/tests/03_handles_profiles.test.sql` (in groups if the pooler circuit breaker trips); run `npm test -- reserved-handles` and confirm it passes with no code change
    - Advisors: security shows exactly the Advisor_Baseline (6 `anon`, 28 `authenticated` function warnings, leaked password protection) and nothing new; performance shows nothing new
    - Update `docs/DATABASE.md`: the reserved handle count is 34 words (change the sentence that states the current count only)
    - Regenerate types to a temporary file and compare; overwrite `src/lib/supabase/types.ts` only if the diff is real (none expected)
    - Commits: `db(profiles): reserve vouches handle` (migration plus the two pgTAP edits); `docs(kiro): update reserved handle count to 34`
    - Close-out, then `git push`
    - _Requirements: 18.6, 18.7, 18.10, 18.11, 18.12, 33.3_

- [x] 3. Updated_at migration
  - [x] 3.1 Re-check usage and write the migration and its pgTAP test
    - Search `src/`, `supabase/tests/`, `supabase/seed/` and `tests/` for any select of `vouches.updated_at` (for example `grep -rn "updated_at" src supabase/tests supabase/seed tests`, then read each hit that mentions vouches). If one is found, stop and tell Dominic (Req 18.4)
    - Confirm the form against migration `20261126002318`: the column list grant is at lines 518 and 519 and there is no table level select, so revoking the column leaves the six other columns granted
    - Run `supabase migration new revoke_vouches_updated_at_select`; the file holds `revoke select (updated_at) on table public.vouches from anon, authenticated;` and nothing else
    - Run `ls supabase/tests` and check that no two files share a number; use the next free number (21 today) for `supabase/tests/21_vouches_updated_at.test.sql`
    - Write the pgTAP file (`begin; select plan(n); ... rollback;`, fixtures in the style of `20_circle_silence.test.sql`: two persons, an accepted connection, one vouch from the author to the subject, `set_config('request.jwt.claims', ...)`, `set local role authenticated`) with the checks of design section 9.2: `has_column_privilege` false for `anon` and `authenticated` on `updated_at`; true for `id, author_profile_id, subject_profile_id, body, top8_position, created_at`; still false for `audience` and `hidden_by_subject`; the author and the subject each get `42501` selecting `updated_at`; the author still reads the granted columns; the subject can still hide (update `hidden_by_subject`); the author can still update `body`, call `set_item_audience` and `set_top8`; as the table owner, set `updated_at` to a past time, update the row and assert it moved (the trigger still runs); the file ends with `rollback;`
    - Do not apply, and do not commit the migration or the test yet: a test that fails before the migration is applied would break a commit
    - _Requirements: 18.2, 18.3, 18.4, 18.8, 18.9_

  - [x] 3.2 **NEEDS DOMINIC:** describe the migration and wait for his go-ahead
    - Show Dominic in the chat: the file name and the exact statement; what it revokes (select on `vouches.updated_at` for `anon` and `authenticated`); what it keeps (every other column grant, the trigger `vouches_set_updated_at`, every policy, guard and function; no function is added); the evidence of Fact 9 (columns granted, unconditional trigger, rolled back probe where `updated_at` moved from 2026-12-02 08:00:10 to 09:57:55); how it is tested (`21_vouches_updated_at.test.sql`); the rollback by a new forward migration (`grant select (updated_at) on table public.vouches to anon, authenticated;`); and that the security advisor stays at the baseline because no function is added
    - **STOP** and wait for his go-ahead. His earlier approval does not replace this step
    - _Requirements: 18.5, 18.15, 25.2_

  - [x] 3.3 Apply the migration and verify
    - Follow the Migration_Workflow: apply to `pavio` only, then `supabase migration fetch --yes`
    - Run `supabase test db --linked supabase/tests/21_vouches_updated_at.test.sql`; also run `20_circle_silence.test.sql` and `01_schema.test.sql`; every file passes and leaves no data behind (confirm with a read only count on `vouches` against the seed total)
    - Advisors: security equals the Advisor_Baseline and nothing new; performance shows nothing new
    - Regenerate types to a temporary file and compare; overwrite `src/lib/supabase/types.ts` only if the diff is real (none expected)
    - Update `docs/DATABASE.md`: the `vouches` column grant no longer includes `updated_at`
    - Record that this migration changes a column privilege and not a policy, guard or function, so no property test file is required (Req 18.13)
    - Commits: `db(vouches): revoke select on updated_at with pgtap test` (migration plus `21_vouches_updated_at.test.sql`); `docs(kiro): record closed vouches updated_at grant`
    - Close-out, then `git push`
    - _Requirements: 18.6, 18.8, 18.9, 18.10, 18.11, 18.12, 18.13, 25.2, 33.3_

- [x] 4. Notification and column exposure checks
  - [x] 4.1 Check the vouch_received notification on real rows
    - Write a one off script in a temporary file outside the repository, run with `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1`, with `SUPABASE_DB_URL` loaded from `.env.local` into the shell without printing it. Do not commit the script
    - Entirely inside `begin; ... rollback;`: read `pg_get_functiondef` of `private.vouches_after_insert` and `private.notify`, and the `notifications` policies and column grants; insert fixtures with fixed uuids (three `auth.users`, three persons, accepted connections from the author to two subjects, one circle owned by the author with one member); as the author call `create_vouch` three times with audience `public`, `connections` and `circles`; as `postgres` read the `vouch_received` rows
    - Assert with visible boolean selects: exactly three rows; every `reference_id` is the vouch id; `data` has exactly the keys `actor_handle`, `actor_display_name`, `actor_type`; `data::text` holds no vouch text, no audience word as a value and no circle uuid; the `circles` vouch also created its notification and `can_view` is true for its subject (decision NQ-1)
    - After the `rollback`, confirm in a new transaction that no fixture row remains. If a finding appears, stop and ask Dominic before any migration (Req 24.5)
    - Keep the output for task 4.3
    - _Requirements: 24.1, 24.2, 24.3, 24.5, 29.2_

  - [x] 4.2 Check column exposure in a rolled back transaction
    - Same method as task 4.1, with two fixture persons and one vouch: as the author, `select audience from public.vouches` and `select hidden_by_subject from public.vouches` each raise `42501`; as the subject, the same two raise `42501` and `select * from public.item_circles` returns zero rows; after the Updated_At_Migration both roles raise `42501` for `select updated_at`; the granted columns still read
    - Confirm nothing is left behind after the `rollback`
    - Keep the output for task 4.3
    - _Requirements: 25.4, 25.5_

  - [x] 4.3 Draft the privacy review file
    - Create `docs/reviews/05-privacy-review.md` with a "Pre implementation checks" section: the Fact 9 finding with its evidence and severity High for the silence promise, the fix (migration and `21_vouches_updated_at.test.sql`), the notification check result, the column exposure result, the note that `content_items.updated_at` is selectable but has no hidden flag (out of scope), and the known limit that a Hidden_Vouch is absent from the subject's Endorsements for every viewer (decision 017). The privacy-reviewer appends its report in task 18.1
    - Commit: `docs(kiro): draft spec 05 privacy review checks`
    - Close-out, then `git push`
    - _Requirements: 24.4, 25.1, 25.2, 25.5, 25.6_

- [x] 5. Pure logic and its unit tests
  - [x] 5.1 Add the Vouch_Schema with tests
    - Add `src/features/vouches/schema.ts` as in design section 2: `BODY_MAX` (500), `countPoints`, `normaliseBody` (`\r\n` to `\n`, strip control characters except `\n`, trim), `bodySchema`, `audienceSchema`, `vouchInputSchema` (a discriminated union on `audience`, with `circleIds` required, at least one and no duplicates, only for `circles`), `createVouchSchema`, `updateVouchSchema`, `top8ListSchema` (at most 8 unique uuids), `top8OpSchema`, `hideSchema`, `deleteSchema` and `readVouchForm`; use `uuidSchema` from `src/lib/validation.ts`; no Supabase, Next.js or React import
    - Add `schema.test.ts`: body of 0, 1, 500 and 501 code points; an emoji counted as one; whitespace only; control characters stripped; `\r\n` to `\n` and newlines kept; each audience; `circles` with no circle id; `public` with circle ids ignored; a non uuid id; duplicate circle ids; `top8ListSchema` for 0, 8, 9 and a duplicate; `top8OpSchema` shapes; `readVouchForm` on a `FormData`
    - Run `npm test -- vouches/schema`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add vouch schema`; `test(vouches): unit test vouch schema`
    - _Requirements: 3.3, 6.9, 21.1, 21.2, 21.3, 21.6, 27.2, 27.9_

  - [x] 5.2 Add the `fill` helper with tests
    - Add `src/lib/i18n/fill.ts` with `fill(text, n)` (`text.replace("{n}", String(n))`) and `src/lib/i18n/fill.test.ts` (one replacement, a text with no `{n}`, zero)
    - Run `npm test -- fill`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(i18n): add fill helper for counts`; `test(i18n): unit test fill helper`
    - _Requirements: 7.1, 20.1_

  - [x] 5.3 Add the Vouch_Button_Function with tests
    - Add `src/features/vouches/button-state.ts` with `VouchState` and `decideVouchButton(viewer, page, rel, existingVouchId)` exactly as the nine rows of design section 1, reusing the three types of `features/relationships/button-state.ts` as type only imports; no Supabase, Next.js or React import
    - Add `button-state.test.ts` with one example per row 1 to 9, plus: a managed page beats an existing vouch, an existing vouch beats eligibility, a pending connection gives `none`, a business to a person gives `none`, a person to a business with no follow gives `none`, an incoming follow gives `none`, signed in but not onboarded gives `none`
    - Run `npm test -- vouches/button-state`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add vouch button decision`; `test(vouches): unit test vouch button decision`
    - _Requirements: 1.1, 1.2, 27.1, 27.9_

  - [x] 5.4 Add the Top8_Logic with tests
    - Add `src/features/vouches/top8-logic.ts` as in design section 4: `TOP8_MAX`, `Top8Refusal`, `Top8Result`, `feature`, `unfeature`, `moveUp`, `moveDown`, `swap` and `validateList`; no function mutates its input; no Supabase, Next.js or React import
    - Add `top8-logic.test.ts`: **Property 4 (the App never sends a Top 8 list of more than eight ids or with a duplicate)**, logic half: tables over lists of length 0 to 8 for each operation; the first and last position; the ninth refused as `full`; a duplicate refused; an absent id; `swap` (incoming takes the outgoing index; refuses an absent outgoing id and an incoming id already present); `unfeature` of an absent id is a no op; the input compared with a frozen copy
    - Run `npm test -- top8-logic`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add top 8 logic`; `test(vouches): unit test top 8 logic`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 27.3, 27.9_

  - [x] 5.5 Add the vouch rows to the Error_Map with their strings
    - Add the eight `vouch.error.*` keys of design section 12 (`load`, `notAllowed`, `exists`, `bodyLength`, `circlesRequired`, `gone`, `top8Full`, `top8Changed`; `error.generic` is reused) to `en.ts` and `sw.ts` together, as its own `feat(i18n)` commit before the code that uses them
    - Edit `src/lib/supabase/errors.ts`: `mapDbError(error, scope = "relationship")` with `ErrorScope`, a `VOUCH_OVERRIDES` table searched first for the `"vouch"` scope (`PT403 acting.not_allowed` to `vouch.error.notAllowed`), and the new rows of design section 5; the default scope keeps every existing call unchanged
    - Extend `src/lib/supabase/errors.test.ts`: every new row maps to a key present in both catalogues; an unknown code gives `error.generic`; `acting.not_allowed` gives `vouch.error.notAllowed` under `"vouch"` and the unchanged relationship message by default; the existing rows are unchanged
    - Run `npm test -- errors`, `npm test -- i18n`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(i18n): add vouch error strings`; `feat(vouches): map vouch database errors by scope`; `test(vouches): unit test vouch error mapping`
    - _Requirements: 3.4, 3.5, 3.6, 20.1, 27.4_

  - [x] 5.6 Add the Card_Profile_Helper with tests
    - Add `src/features/profiles/card-profiles.ts` (`import "server-only"`) with `CardProfile` (`id`, `handle`, `displayName`, `dotColour`, using the existing dot colour type) and `getCardProfiles(ids)`: one `from("profiles").select("id, handle, display_name, dot_colour").in("id", [...ids])` through the session client; a failed read logs scope and code through `logDbError` and returns an empty map; add the comment `shortcut: .in() puts the ids in the URL (about 150 uuids); chunk the ids if one page can pass that.`
    - Add `card-profiles.test.ts` with a mocked client (mock `server-only` as the existing query tests do): one `.in` call on exactly the four public columns; an empty id list; a Map keyed by id; an error returns an empty Map and logs only a scope and a code
    - Run `npm test -- card-profiles`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(profiles): add card profile helper`; `test(profiles): unit test card profile helper`
    - _Requirements: 11.7, 12.8, 13.2, 22.2_

  - [x] 5.7 Add the view models with tests
    - Add `src/features/vouches/view-models.ts` (pure) with `toTop8Card`, `toEndorsementCard`, `toWrittenRow` and `toReceivedRow` as in design sections 4 to 7: `href` as `/` plus `encodeURIComponent(handle)` or `null`, the excerpt from `excerptOf(row)` of `features/view-as/excerpt`, the full text for an endorsement, the `narrowed` boolean on a written row, and `hidden` only on a received row; no model has a key derived from `hidden_by_subject` (except the received row), an audience value or a circle field
    - Add `view-models.test.ts`: a full name; a missing name; a missing handle; a 600 code point body (excerpt cut, endorsement full); line breaks; a text that looks like a link or HTML; every dot colour; **Properties 2 and 3**: the key set of each model other than the received row has no `hidden*`, `audience*`, `circle*` or `updated*` key, and the received row has `hidden` and nothing else of that kind
    - Run `npm test -- vouches/view-models`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add vouch view models`; `test(vouches): unit test vouch view models`
    - Close-out, then `git push`
    - _Requirements: 8.3, 10.2, 12.2, 12.3, 12.6, 12.7, 12.8, 27.5, 27.9_

- [x] 6. Strings
  - [x] 6.1 Add the remaining English and Swahili strings
    - Add to `src/config/strings/en.ts` and `sw.ts` together every key of the design section 12 table that is not yet present: `nav.vouches`, the `vouch.button.*`, `vouch.form.*`, `vouch.notice.*`, `vouch.tab.*`, `vouch.tabs.label`, `vouch.written.*`, `vouch.action.*`, `vouch.aria.*`, `vouch.received.*`, `vouch.section.*`, `vouch.showAll`, `vouch.prompt.*`, `vouch.loading` and `search.card.trust.one` and `search.card.trust.many`; the reused keys (`common.save`, `common.cancel`, `common.confirm`, `error.generic`, `error.retry`, `viewAs.card.unknownName`, `circles.allFollowers`) are not added again
    - Counts use `{n}` and `fill`; no key is used by code yet
    - Run `npm test -- i18n` and `npm run typecheck`
    - Commit: `feat(i18n): add vouch strings in english and swahili`
    - _Requirements: 20.1, 20.2_

  - [x] 6.2 Check parity and list the new Swahili strings
    - Run the key parity test (`src/lib/i18n/index.test.ts`); confirm `en.ts` and `sw.ts` hold the same key set and every new key is non empty in both
    - Write every new Swahili string (key, English text, Swahili text, including the task 5.5 error keys) into a scratch section of `DEVLOG.md` for the pull request, and note that the second native speaker check in `docs/LEGAL.md` stays open (Dominic reviews the list in task 15)
    - Commit: `docs(kiro): list spec 05 swahili strings for review`
    - Close-out, then `git push`
    - _Requirements: 20.1, 20.4, 20.5_

- [x] 7. Route gates, vouch queries, actions and form routes
  - [x] 7.1 Gate the new routes before any exists
    - Edit `src/proxy.ts`: add `"/vouches"` to `APP_ROUTES`
    - Edit `src/lib/pwa/network-only.ts`: add `"/vouches"` to `NETWORK_ONLY_PREFIXES`
    - Edit `src/app/robots.ts`: add `"/vouches$"`, `"/vouches?"` and `"/vouches/"` to `disallow`; never a bare `/vouches`; the sitemap stays unchanged
    - Extend `src/proxy.test.ts` (`/vouches` and `/vouches/x` are app routes, `/vouchesx` is not; signed out `/vouches?tab=received` redirects to `/sign-in?next=` with the exact path and query; `/vouches` responses carry `private, no-store`), `src/lib/pwa/network-only.test.ts` (`/vouches`, `/vouches/x`, `/vouches/<id>/edit` are network only, `/vouchesx` is not) and `src/app/robots.test.ts` (the three entries are present; the test matcher blocks `/vouches`, `/vouches?tab=received` and `/vouches/new` and leaves `/vouchesx` open; the sitemap lists no `/vouches`)
    - Run `npm test -- proxy network-only robots`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): gate vouches routes in the proxy`; `feat(pwa): bypass service worker cache for vouches`; `feat(vouches): disallow vouches in robots`; `test(vouches): unit test vouches route gates`
    - _Requirements: 15.2, 15.3, 19.1, 19.2, 19.3, 27.8_

  - [x] 7.2 Add the Vouch_Queries with mocked client tests
    - Add `src/features/vouches/queries.ts` (`import "server-only"`) as in design section 6: `getWrittenVouches`, `getFeaturedIds`, `getVouchForEdit`, `findMyVouchAbout`, `getVouchAudience` (`rpc("item_audience")`), `getReceivedVouches` (`rpc("my_received_vouches")`) and `getVouchState` (runs `findMyVouchAbout` only for an onboarded viewer and a page that is not a managed page or a business to person pair, then calls `decideVouchButton`); granted columns only, filtered to the acting author; never `audience`, `hidden_by_subject` or `updated_at`; nothing from `features/circles`; reads throw on a database error and the route logs scope and code
    - Add `queries.test.ts` with a mocked client: the `select` argument of every `vouches` read (**Property 2**, select half), the author and subject filters, `getReceivedVouches` is the only source of `hidden`, `getVouchState` makes no read for a signed out or a managed page, and `console` output holds only a scope and a code
    - Run `npm test -- vouches/queries`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add vouch queries`; `test(vouches): unit test vouch queries with a mocked client`
    - _Requirements: 1.7, 1.9, 5.5, 5.6, 8.1, 10.1, 10.3, 22.2, 27.9_

  - [x] 7.3 Add the create, update and delete actions with tests
    - Add `src/features/vouches/actions.ts` (`"use server"`) with `VouchActionResult`, `createVouch`, `updateVouch` and `deleteVouch` as in design section 3: parse with the Vouch_Schema, acting profile from `getActingContext()` only, session client, `mapDbError(error, "vouch")`, `logDbError(scope, error)`; `createVouch` calls `rpc("create_vouch", ...)` once (`p_circle_ids` only for `circles`), maps `vouches_author_subject_key` to `kind: "exists"`, and redirects to `/<handle>?vouch=sent`; `updateVouch` loads the vouch and its audience, sends the body update first, then `set_item_audience` with the full circle list (compared as sets), stops at the first failure, revalidates, and redirects to `/<handle>?vouch=saved`, with no call when nothing changed; `deleteVouch` deletes with the author filter and treats zero rows as `vouch.error.gone`; `revalidatePath("/vouches")` and `revalidatePath("/", "layout")` after each write
    - Add `actions.test.ts` with a mocked client: a parse failure and a signed out or not onboarded context make no database call; the author id is only the acting profile; create arguments; the `exists` kind; edit order, stop on first failure and no call when unchanged; delete and update with zero rows give `gone`; no message is sent to the subject; `console` output holds only a scope and a code
    - Run `npm test -- vouches/actions`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add create, update and delete vouch actions`; `test(vouches): unit test vouch actions with a mocked client`
    - _Requirements: 3.1, 3.2, 3.4, 3.7, 3.8, 4.1, 4.2, 4.3, 4.4, 4.6, 4.8, 21.4, 21.5, 22.2, 23.1, 23.2, 23.3, 23.4_

  - [x] 7.4 Add the Top 8 and hide actions with tests
    - In `src/features/vouches/actions.ts` add `saveTop8` (parse `top8OpSchema`, read `getFeaturedIds`, apply Top8_Logic, refuse with `vouch.error.top8Full` or `vouch.error.top8Changed` and no write, check `top8ListSchema`, one `rpc("set_top8", ...)`, `revalidatePath("/vouches")` on success and failure) and `setVouchHidden` (update only `hidden_by_subject`, filtered to the subject, zero rows gives `gone`, no notification)
    - Extend `actions.test.ts`: **Property 4**, action half: the `rpc` spy receives exactly one call with the expected ordered list, or none after a refusal, and the list always satisfies `top8ListSchema`; `setVouchHidden` updates nothing else and is filtered to the acting subject
    - Run `npm test -- vouches/actions`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add top 8 and hide vouch actions`; `test(vouches): unit test top 8 and hide actions`
    - _Requirements: 6.2, 6.3, 6.5, 6.9, 6.10, 6.11, 9.2, 9.3, 9.4, 9.5, 10.1, 23.1_

  - [x] 7.5 Build the VouchForm and the create route
    - Add `src/features/vouches/vouch-form.tsx` (client): props are plain `{ id, label }` circles, `initial`, the subject name and handle, `lang`; a textarea with a counter from `countPoints(normaliseBody(value))` and the `vouch.form.counter` string, native radios for `public`, `connections` and `circles` (public default in create mode), native checkboxes for the author's circles only while `circles` is selected, the search note, the no circles line with a link to `/circles`, a 44 px Send or Save button, a shown "already vouched" link to `/<handle>` for `kind: "exists"`, and `role="alert"` messages; the form is keyed by a snapshot string so a reload remounts it; no horizontal scroll at 360 px
    - Add `src/app/(app)/vouches/new/page.tsx`: validate `to` with the handle rules, `notFound()` for a missing or unknown handle (no `loading.tsx` anywhere under `/vouches`), `getVouchState` and redirect to the profile when the state is not `vouch`, read circles with `listCircles` in the route file only, pass `{ id, label }` props (label is `private_name`, or `t("circles.allFollowers")`), `noindex`, title `Pavio`
    - Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`
    - Commits: `feat(vouches): add vouch form`; `feat(vouches): add create vouch route`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 19.4, 21.6, 22.1, 22.6, 28.6_

  - [x] 7.6 Add the edit route and the delete control
    - Add `src/app/(app)/vouches/[id]/edit/page.tsx`: a non uuid id, a missing vouch and another author's vouch all call `notFound()`; read `getVouchForEdit`, `getVouchAudience` and `listCircles` in parallel; redirect to the profile when the state is not `edit`; pass the initial body, audience and circle ids to `VouchForm`, which shows the Delete control behind the existing `ConfirmDialog` (`vouch.form.deleteConfirm`) and calls `deleteVouch`; no "edited" label and no `updated_at`
    - Add one unit test of the form props mapping if logic was added outside the form; otherwise rely on the actions test
    - Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add edit vouch route and delete control`
    - Close-out, then `git push`
    - _Requirements: 2.1, 2.6, 2.9, 4.1, 4.2, 4.5, 4.6, 4.7, 10.3, 19.4_

- [x] 8. The Vouches_Screen
  - [x] 8.1 Build the screen shell and the read only Written_Tab
    - Add `src/app/(app)/vouches/page.tsx`: parse `tab` with `z.enum(["written", "received"]).catch("written")`; tabs as native links (`aria-current`), the list wrapped in `<Suspense>` with the `vouch.loading` fallback inside the page (no `loading.tsx`), `noindex` and title `Pavio`; a failed read shows `vouch.error.load` with a retry link and logs scope and code only
    - Written_Tab: `getWrittenVouches`, subject names and handles through `getCardProfiles`, featured vouches first in position order then the rest newest first, "N of 8 featured" with `fill`, an empty state with a link to `/connections`, and for each featured vouch the audience from `getVouchAudience` (at most 8 calls with `Promise.all`) kept only as the boolean `narrowed`; show the narrow note on a featured vouch whose audience is not public, and only to the author
    - Add `src/features/vouches/written-list.tsx` as a display list for now (Edit link per row, position, featured badge)
    - Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add vouches screen with written tab`
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 7.1, 7.2, 7.3, 7.4, 19.4_

  - [x] 8.2 Add Feature, Unfeature, Move up and Move down
    - Make `written-list.tsx` a client component (props are serialisable `WrittenRowModel[]` and `lang`) with native `<button>` elements calling `saveTop8` for `feature`, `unfeature`, `up` and `down`; Move up is `disabled` on the first featured row and Move down on the last; every button has an `aria-label` made from the `vouch.aria.*` text and the subject's name; one `<p role="status">` or `<p role="alert">` above the list shows the result; the list reloads after every save, successful or not; 44 px targets; no drag and drop
    - Add `written-list.test.ts` (markup): disabled states, accessible names with the subject's name, no `hidden`, `audience` or circle text in the markup
    - Run `npm test -- written-list`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add feature, unfeature and reorder controls`
    - _Requirements: 6.1, 6.4, 6.5, 6.6, 6.7, 6.10, 6.11, 5.8_

  - [x] 8.3 Add the swap and the full message
    - In `written-list.tsx`, when the Top 8 holds 8 featured vouches, a non featured row shows "Replace in my Top 8" as a native `<details>` holding a `<select>` of the featured vouches and a confirm button that posts `swap`; featuring a ninth vouch shows `vouch.error.top8Full` in the page and never an error page; a `top8Changed` result asks the author to reload
    - Extend `written-list.test.ts`: the replace control appears only on a non featured row of a full Top 8
    - Run `npm test -- written-list`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add replace in top 8 control`
    - _Requirements: 6.2, 6.8, 6.11_

  - [x] 8.4 Add the read only Received_Tab
    - Received_Tab in `page.tsx`: `getReceivedVouches` for the acting profile, author names and handles through `getCardProfiles`, newest first, including hidden vouches, text and date, a "Hidden from your page" state, a translated empty state, the line that hiding removes the vouch from the person's own page and the author is not told, and no edit, delete or feature control; never an audience or a circle; for a business only the vouches about the business itself
    - Add `src/features/vouches/received-list.tsx` (display only for now) and `received-list.test.ts` (markup of rows with every audience contains no audience word as a value and no uuid other than the vouch id: **Property 3**)
    - Run `npm test -- received-list`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add received tab`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.6, 10.2_

  - [x] 8.5 Add Hide from my page and Show again
    - Make `received-list.tsx` a client component with native buttons "Hide from my page" and "Show again" calling `setVouchHidden`, shown only here and only to the subject; a `gone` result shows the translated message; the list reloads after each call; the accessible name includes the author's name
    - Extend `received-list.test.ts`: the right control per state, no other control, accessible names
    - Run `npm test -- received-list`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commit: `feat(vouches): add hide and show controls to received tab`
    - Close-out, then `git push`
    - _Requirements: 9.1, 9.2, 9.4, 9.7_

- [x] 9. Section renderers, shared SectionList and page rows
  - [x] 9.1 Add the Top8_Card and the Endorsement_Card with tests
    - Add `src/features/vouches/top8-card.tsx` and `endorsement-card.tsx` as pure display components over the view models: `InitialsAvatar` on the dot colour, one stretched link to `/<handle>` with `prefetch={false}` and a 44 px target, `whitespace-pre-line break-words` text, `viewAs.card.unknownName` when the name is missing, a link only when a handle is known; no Server_Action, `supabase`, `admin`, `relationship-button` or `features/circles` import; no audience, hidden or circle prop
    - Add `vouch-cards.test.ts` (markup): a full card, a missing name and handle, a long word, text that looks like a link or HTML is escaped, exactly one `<a` per card, every dot colour
    - Run `npm test -- vouch-cards`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add top 8 and endorsement cards`; `test(vouches): unit test vouch card markup`
    - _Requirements: 12.2, 12.3, 12.4, 12.7, 12.8, 12.9_

  - [x] 9.2 Extend RendererProps and register the two renderers
    - Edit `src/features/view-as/registry.ts`: `RendererProps` gets optional `author` and `subject` (`CardProfile | null`) additively; `RENDERERS = { top8: Top8Card, received: EndorsementCard }`; nothing registered for `writing`, `gallery`, `status` or `story`; `GenericCard` and `lookupRenderer` unchanged
    - Edit `src/features/view-as/registry.test.ts`: replace the assertion `expect(RENDERERS).toEqual({})` with one that checks exactly the keys `top8` and `received`, the lookup for those keys, and the Generic_Card fallback for `writing`, `gallery`, `status` and `story`
    - Run `npm test -- view-as/registry`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(view-as): register top 8 and endorsement renderers`; `test(view-as): unit test renderer registry entries`
    - _Requirements: 12.1, 12.5, 27.6_

  - [x] 9.3 Extend the SectionList and move the preview to the Card_Profile_Helper
    - Edit `src/features/view-as/section-list.tsx` as in design section 7: props `groups`, `profiles` (replaces `names`, filling `authorName`, `subjectName`, `author` and `subject`), `lang`, `sections`, `showEmpty`, optional `headings` and `top8Prompt`; export `ENDORSEMENTS_VISIBLE = 6` and put `received` rows beyond the sixth inside one native `<details>` with `vouch.showAll`; a section with no rows renders nothing when `showEmpty` is false, except the Top 8 with a `top8Prompt`; the Top 8 is a plain `<ul>` of the returned rows with no empty slot and no count
    - Add `src/features/vouches/owner-prompt.tsx`: the Owner_Prompt line (`vouch.prompt.person` or `vouch.prompt.business`) with a link to `/vouches`, `prefetch={false}`, 44 px target
    - Edit `src/app/(app)/view-as/page.tsx`: use `getCardProfiles` instead of `getDisplayNames`, pass `profiles`, `sections={["content","top8","received","other"]}` and `showEmpty`; remove `getDisplayNames` from `src/features/view-as/queries.ts`; the route, the `view_as` call and the silence rules are unchanged. This changes one Spec 03 behaviour: the preview now caps endorsements at 6 (noted in decision 019)
    - Update `section-list.test.ts` (and `generic-card.test.ts` if it uses `names`): **Property 1 (the page renders exactly the rows page_items returned, in order)**: tables of 0, 1, 3, 6, 7 and 12 `received` rows, `top8` of 0, 1 and 8, a `content` row and an `other` row on the page sections, missing profile map entries; order compared with the input; the cap and `<details>`; `showEmpty` true and false; the owner prompt only when `top8Prompt` is given; the heading override
    - Run `npm test -- section-list generic-card view-as`, `npm run typecheck`, `npm run lint` and `npm run build`; the existing `view-as/silence.test.ts` passes unchanged
    - Commits: `feat(view-as): add section list props, endorsement cap and owner prompt`; `refactor(view-as): load preview card profiles through the shared helper`; `test(view-as): unit test section list rules`
    - _Requirements: 11.4, 11.5, 12.8, 13.1, 13.2, 13.3, 13.5, 13.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 28.7_

  - [x] 9.4 Add the page rows module with tests
    - Add `src/features/profiles/page-rows.ts` (`import "server-only"`) with `getPageRows(ownerId, viewerId, options?)`: the only caller of `page_items`; one `rpc("page_items", { p_owner, p_viewer })` through the session client with the one marked cast for the null viewer (comment `shortcut: generated Args types the viewer as string; the function accepts null for a signed out visitor.`); an optional `{ prefetch: true }` returns `{ ok: true, rows: [] }` without any read; an error logs `logDbError("profile.rows", error)` and returns `{ ok: false }`; `ViewAsRow` reused as a type
    - Add `page-rows.test.ts` with a mocked client: rows forwarded untouched and in order, `null` passed for a signed out viewer, an error returns `{ ok: false }` with nothing logged but scope and code, and **Property 5**, unit half: with `{ prefetch: true }` the `rpc` spy is never called
    - Run `npm test -- page-rows`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(profiles): add page rows module`; `test(profiles): unit test page rows with a mocked client`
    - Close-out, then `git push`
    - _Requirements: 11.1, 11.2, 11.8, 15.4, 27.9, 28.4_

- [x] 10. The profile page
  - [x] 10.1 Add the VouchButton and the PublicProfile slots
    - Add `src/features/vouches/vouch-button.tsx` (server component, props `state`, `handle`, `vouchId`, `lang`): `null` for `none`; a `Button asChild variant="outline"` link with `prefetch={false}` to `/sign-in?next=/<handle>`, `/vouches/new?to=<handle>` or `/vouches/<id>/edit`; 44 px and a visible focus ring; no `features/circles` import
    - Edit `src/features/profiles/public-profile.tsx`: render the Vouch_Button next to the `cta` in one flex row and render `children` (the sections) after the links; update `public-profile.test.ts` for the slot and for the `none` state rendering nothing
    - Add `vouch-button.test.ts` (markup): each state, the exact `href`, `none` renders an empty string
    - Run `npm test -- vouch-button public-profile`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(vouches): add vouch button`; `feat(profiles): add vouch button and sections slots to public profile`; `test(vouches): unit test vouch button markup`
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.8, 1.9_

  - [x] 10.2 Show Top 8 and Endorsements on the profile page
    - Edit `src/app/(public)/[handle]/page.tsx` as in design section 7: `isPrefetchRequest(await headers())` from `features/search/decision`; viewer id from the same `getActingContext()` result (never a parameter, header or cookie value); in parallel `getPageRows(profile.id, viewerId, { prefetch })` and `getVouchState` (which takes the same optional prefetch flag and then makes no lookup); `groupRows`, `getCardProfiles` for the author and subject ids of the `top8` and `received` rows; render `PublicProfile` with the `vouch` state and a `SectionList` with `sections={["top8","received"]}`, `showEmpty={false}`, the person or business Top 8 `headings` and a `top8Prompt` (the `OwnerPrompt`) only when the viewer id equals the profile id; a `?vouch=sent|saved` query (`z.enum(...).catch(undefined)`) shows one `<p role="status">`; a failed `getPageRows` shows the header and one translated generic line in place of the sections; a prefetch renders the header and links and no vouch rows; the page never calls `can_view` or `story_label` and never reads `vouches` or `content_items`; the not found behaviour is unchanged
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (existing profile tests still pass)
    - Commit: `feat(profiles): show top 8 and endorsements on profile pages`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 14.1, 14.2, 14.3, 14.4, 14.5, 14.8, 15.4, 22.1_

  - [x] 10.3 Send `private, no-store` for every profile response
    - Edit `src/proxy.ts`: change the final condition to `isAppRoute(pathname) || isSearchPath(pathname) || isProfilePath(pathname)`; leave the matcher unchanged so prefetch requests still skip the Proxy
    - Edit `src/proxy.test.ts`: flip the existing test `adds no no-store header for a signed out profile request` so a signed out `/amina`, a missing handle and a reserved handle (`/admin`) all get `private, no-store`; add `unstable_doesMiddlewareMatch` cases from `next/experimental/testing/server` with the exported `config` (`/amina` matches with no headers; does not match with `next-router-prefetch: 1`; does not match with `purpose: prefetch`; does not match `/_next/static/x`); confirm the function exists in Next 16.4.6 and, if it does not, test the matcher regex directly and note it in `DEVLOG.md`
    - Run `npm test -- proxy`, `npm run typecheck`, `npm run lint` and `npm run test:e2e` (`sw-cache.spec.ts` must still show `/offline` precached)
    - Commits: `feat(profiles): send no-store for every profile response`; `test(profiles): unit test profile cache headers and prefetch matcher`
    - Close-out, then `git push`
    - _Requirements: 11.9, 15.1, 15.4, 27.8_

- [x] 11. Navigation link and Search_Trust line
  - [x] 11.1 Add the Vouches link to the app shell
    - Edit `src/app/(app)/layout.tsx`: add `{ key: "nav.vouches", href: "/vouches" }` after Circles with `prefetch={false}`, the existing `aria-current="page"` rule (`isCurrent` already covers `/vouches/new` and `/vouches/<id>/edit`) and a 44 px target; `/vouches` is already in `APP_ROUTES` (task 7.1)
    - Add a source test `src/features/vouches/nav.test.ts` that reads the layout: the Vouches item has `href: "/vouches"` and `prefetch={false}`, and the profile page has no other link to `/vouches` than the Vouch_Button and the Owner_Prompt
    - Run `npm test -- vouches/nav`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e`
    - Commits: `feat(vouches): add vouches link to the app shell`; `test(vouches): unit test vouches nav link source`
    - _Requirements: 17.1, 17.2, 17.3_

  - [x] 11.2 Show Search_Trust on the search result card
    - Edit `src/features/search/result-card.tsx`: when the model's `searchTrust` is above 0, render one `<p className="text-sm text-muted-foreground">` with `t("search.card.trust.one")` for 1 and `fill(t("search.card.trust.many"), n)` otherwise; render nothing for 0; add no query, no ranking and no other change to the card (decision 016 is not edited)
    - Update `src/features/search/result-card.test.ts` (the Spec 04 test that asserted the trust value is absent from the markup now expects the line for a value above 0 and nothing for 0): absent for 0, "1 person" for 1, `{n}` filled for 3, in both languages; the other Spec 04 assertions still pass; update `src/features/search/silence.test.ts` only if a rule needs the new `fill` import allowed, without loosening any rule
    - Run `npm test -- search`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commits: `feat(search): show vouched by line on result cards`; `test(search): update result card tests for the trust line`
    - Close-out, then `git push`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 27.9_

- [x] 12. Silence and structure tests
  - [x] 12.1 Add the vouches silence test
    - Add `src/features/vouches/silence.test.ts` in the style of `src/features/view-as/silence.test.ts`, scanning the non test files of `src/features/vouches/`, `src/app/(app)/vouches/`, `src/app/(public)/[handle]/page.tsx`, `src/features/profiles/page-rows.ts` and `card-profiles.ts`; **fail on any match, no warn only mode**
    - Rules of design section 11, each with a bad fixture string (fires) and an allowed fixture: `from("vouches")` outside `queries.ts` and `actions.ts`, and any `from("vouches"` or `from("content_items"` in a page, component or `section-list.tsx`; a `.select("...")` containing `audience`, `hidden_by_subject` or `updated_at`; `hidden_by_subject` outside `queries.ts` and `actions.ts`, and the word `hidden` in a view model or component other than `received-list.tsx` and `ReceivedVouch`; `can_view` or `story_label`; `page_items` outside `src/features/profiles/page-rows.ts`; an import of `supabase/admin`; `NEXT_PUBLIC_`; `dangerouslySetInnerHTML`; a `console` call mentioning `body`, `audience`, `circle`, `text` or `.message`; any `features/circles` import under `src/features/vouches/`; `private_name` or `member_label` in a file the profile page imports; `top8-card.tsx`, `endorsement-card.tsx` and `section-list.tsx` importing a Server_Action, `supabase`, `relationship-button` or `admin`; a `<Link` with no `prefetch={false}` in the vouch components
    - Do not edit `src/features/view-as/silence.test.ts`; the new renderers pass its rules as they are
    - Run `npm test -- silence`, `npm run typecheck` and `npm run lint`
    - Commit: `test(vouches): add source scan for vouch silence rules`
    - _Requirements: 10.1, 10.2, 12.4, 13.6, 22.1, 22.2, 22.3, 22.4, 28.1, 28.2, 28.3, 28.4, 28.5, 28.6, 28.7_

  - [x] 12.2 Add the same SectionList test and the route coverage assertion
    - Add `src/features/view-as/section-list.shared.test.ts`: reads `src/app/(public)/[handle]/page.tsx` and `src/app/(app)/view-as/page.tsx`, asserts both import from `@/features/view-as/section-list`, that no other file under `src/` exports a `SectionList`, and that `RENDERERS` has the keys `top8` and `received`
    - Edit `src/lib/supabase/reserved-handles.test.ts`: add one assertion that `vouches` is among the routes it found now that `src/app/(app)/vouches/` exists; run the whole file and confirm it passes
    - Run `npm test -- section-list.shared reserved-handles`, `npm run typecheck` and `npm run lint`
    - Commits: `test(view-as): test that page and preview share one section list`; `test(profiles): assert vouches route is covered by a reserved handle`
    - Close-out, then `git push`
    - _Requirements: 13.4, 19.5, 27.7_

- [x] 13. **NEEDS DOMINIC:** demo data and the demo login
  - [x] 13.1 **NEEDS DOMINIC:** list the missing demo data and ask
    - Do not read credentials, edit `supabase/seed/`, run a seed or change hosted data. Show Dominic these numbered steps in this order (Req 32.4) and stop at the first one that needs him:
    - 1. The cast in `supabase/seed/cast.ts` already has Amina featuring two people (f3 to Brian, f6 to Kahawa Corner), a `connections` vouch (f3, f7), a `circles` vouch (f4 to Zawadi) and a vouch hidden by its subject (f7, on Amina). It lacks Brian hiding one received vouch. Add to `VOUCHES` the entry `{ id: "00000000-0000-4000-8000-0000000000f8", author: "otieno", subject: "brian", body: <invented sentence>, audience: "public", top8Position: null, hiddenBySubject: true, circles: [] }` (Otieno and Brian are an accepted connection and no Otieno to Brian vouch exists)
    - 2. Optional: add `{ id: "...f9", author: "kahawacorner", subject: "shambafresh", audience: "public", top8Position: 1, hiddenBySubject: false, circles: [] }` so `/kahawacorner` shows "Trusted partners" (the two businesses are an accepted connection)
    - 3. If he approves: Kiro edits only files under `supabase/seed/` (and the seed README count: "seven vouches" becomes eight or nine), shows the diff, asks for an explicit yes before `npm run seed` against the hosted project, then runs `npm run seed:verify` and updates any count or fingerprint a seed test holds. Commit: `feat(seed): add vouch demo entries`. If he declines: the hide flow is shown on Amina's page and the skip is recorded in `DEVLOG.md` and the pull request
    - 4. Demo login question. Seeded emails cannot receive a magic link. Option A (recommended, as in Specs 02 to 04): Dominic signs in as himself with two real logins, connects them and reviews the vouch flow between them; no signed in Playwright test. Option B: he changes one demo auth email in the Supabase dashboard to an inbox he controls (edits hosted auth data, needs his explicit yes). Option C (refused by `privacy.md`): a session minting helper that needs the secret key outside `supabase/seed/`. Proceed with A unless he chooses otherwise. Never invent, print or log a credential
    - **STOP** and wait for his answers before task 14
    - _Requirements: 32.1, 32.2, 32.3, 32.4, 32.5_

- [x] 14. Playwright smoke tests
  - [x] 14.1 Add the gate, header and cache tests
    - Add `tests/e2e/vouches.spec.ts` (360 px and 1440 px projects; set `E2E_PORT` if port 3000 is busy): a signed out `/vouches` redirects to `/sign-in?next=%2Fvouches` and the response `Cache-Control` holds `private` and `no-store`; a signed out `/amina` response carries `private` and `no-store`; after visiting `/vouches` and `/amina` no Cache Storage entry has either path; `/missinghandle` and `/admin` give the same status, headers and `main` text; `/otieno` signed out renders no vouch heading
    - Run `npm run test:e2e`
    - Commit: `test(vouches): add e2e tests for gates, headers and cache`
    - _Requirements: 30.1, 30.2, 30.4, 30.5, 30.7_

  - [x] 14.2 Add the demo data and prefetch tests
    - In `tests/e2e/vouches.spec.ts` add, skipping with a recorded reason when the demo cast is absent from the hosted database: signed out `/amina` shows the Endorsements section with Brian's public text `Amina rebuilt my eating habits` and Amina's Top 8 with the public Kahawa Corner entry, and shows neither `Brian explains money clearly` (connections) nor `Zawadi makes everyone look like themselves` (circles)
    - Prefetch control test (**Property 5**, Playwright half): `request.get("/amina")` with no extra headers returns a body holding the public control text; then the same URL with headers `{ "next-router-prefetch": "1" }`, `{ purpose: "prefetch" }` and `{ rsc: "1", "next-router-prefetch": "1" }` returns a body with none of the vouch texts; confirm the status of the prefetch responses on the first run and note it in `DEVLOG.md`
    - Do not add a signed in test unless Dominic chose option B in task 13; record the skip and its reason in `DEVLOG.md` and later in the pull request
    - Run `npm run test:e2e`
    - Commit: `test(vouches): add e2e tests for public vouches and prefetch`
    - Close-out, then `git push`
    - _Requirements: 15.4, 30.3, 30.6, 30.7, 30.8_

- [x] 15. **NEEDS DOMINIC:** Swahili review
  - [x] 15.1 **NEEDS DOMINIC:** review the Swahili strings
    - Show Dominic the list from task 6.2 and ask him to approve or correct each string. Do not change a string he has not corrected. Apply his corrections to `sw.ts` only, keeping the key set identical, and run `npm test -- i18n` and `npm run typecheck`
    - **STOP** and wait for his answer before task 16
    - Commit: `fix(i18n): apply reviewed swahili strings for vouches` (only if he changed any)
    - Close-out, then `git push`
    - _Requirements: 20.2, 20.4, 20.5_

- [x] 16. Documents
  - [x] 16.1 Update the project documents
    - `docs/ARCHITECTURE.md`: the `/vouches` routes, the `features/vouches` folder, the profile page calling `page_items` once through `profiles/page-rows.ts`, the two registered renderers, the shared `SectionList`
    - `docs/SECURITY.md`: the new routes, what the profile page cached before (signed in only `no-store`) and now (every non prefetch response `private, no-store` plus the page level prefetch guard), the silence rules, the closed `vouches.updated_at` column, and the known limit that a Hidden_Vouch is absent from the subject's Endorsements for every viewer including the author
    - `docs/DATABASE.md`: check that the reserved word count (34) and the `vouches` grant (no `updated_at`) from tasks 2.2 and 3.3 are correct; change nothing else
    - `docs/LEGAL.md`: add that vouch text is public user content and falls under the existing abuse and reporting gap; do not re-add the property test row and do not touch the rows added by the earlier docs commit
    - `docs/future-features.md`: a subject declining a vouch (decision NQ-4), a batch audience read, chunking the card profile read
    - `AGENTS.md`: change the "Never touch" line for `supabase db reset --linked` to drop "unless Dominic explicitly asks", to match Req 26.4
    - `PROGRESS.md` and `DEVLOG.md`: final entry, including the skipped property runs with the reason, the skipped signed in e2e test with its reason and any demo data skip
    - Commits: `docs(kiro): update architecture, security and database notes for spec 05`; `docs(kiro): note vouch text and future vouch ideas`; `docs(kiro): forbid db reset linked without exception`
    - _Requirements: 10.6, 15.5, 22.5, 26.4, 29.3, 29.4, 33.1, 33.2, 33.3, 33.4, 33.6, 33.7, 33.8_

  - [x] 16.2 Write the decision records
    - Write `docs/decisions/017-hidden-vouch-absence-and-profile-caching.md` (what the Database does with a Hidden_Vouch, who can notice, why Dominic accepts it, what removing it would need; the before and after of profile caching)
    - Write `018-vouch-button-and-form-routes.md`, `019-profile-sections-and-shared-section-list.md` (also the cap of 6 in the preview as a Spec 03 change, and the note that preview card links are navigation only), `020-top8-as-one-set-top8-call.md`, `021-search-trust-line.md` and `022-close-vouches-updated-at.md`, each with context, decision and consequences as in design "Decisions to record"
    - Add one line to `docs/decisions/013-preview-is-read-only-by-construction.md` that the cards in the preview link to `/<handle>` as navigation only (a `GET`, no write)
    - Commit: `docs(kiro): record spec 05 decisions 017 to 022`
    - Close-out, then `git push`
    - _Requirements: 10.6, 33.5_

- [x] 17. Final checks
  - [x] 17.1 Run every check once
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (set `E2E_PORT` if port 3000 is busy); all must pass
    - Run the pgTAP files this spec touched or added: `01_schema`, `03_handles_profiles`, `17_terms_acceptances`, `21_vouches_updated_at` (in groups if the pooler circuit breaker trips); no test leaves data behind
    - Check the security advisor (MCP `get_advisors` or `supabase db advisors --linked`): exactly the Advisor_Baseline of 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning; the performance advisor shows nothing new
    - Confirm `git diff main --stat -- supabase/migrations` lists only the two migrations of tasks 2 and 3
    - Run no property test and do not run the Property_Suite
    - Confirm no test data was left in the hosted database
    - No commit unless a fix was needed
    - _Requirements: 29.1, 31.1, 31.2, 31.3, 31.4_

- [ ] 18. Reviews
  - [x] 18.1 Run the privacy-reviewer
    - Invoke `privacy-reviewer`. Ask it to confirm: what a vouch can reveal to the author, the subject and strangers; the hidden flag only through `my_received_vouches`; the audience and circles never reaching a subject or a card; the notification content (task 4.1); the closed `updated_at` column; the page cache and the prefetch guard
    - Fix every Critical and High finding in new atomic commits; append the report to `docs/reviews/05-privacy-review.md`
    - _Requirements: 34.3, 34.5_

  - [x] 18.2 Run the security-reviewer
    - Invoke `security-reviewer` on the new routes, the Server_Actions and their Zod validation, the text rendering, the headers and caching change, the robots rules and the absence of any secret or `NEXT_PUBLIC_` value. If no security-reviewer agent is available, do a documented self review as in Spec 02. Fix every Critical and High finding in new commits; save the report as `docs/reviews/05-security-review.md`
    - _Requirements: 34.3, 34.5_

  - [x] 18.3 **NEEDS DOMINIC:** run the design-reviewer with screenshots
    - Ask Dominic to run `npm run dev` himself if the app is not running, to have the demo data from task 13 in place, and (login option A) to sign in with his two real logins connected to each other, because the design-reviewer cannot sign in to the seeded accounts. Invoke `design-reviewer` for screenshots of: the Vouch_Form, the Vouches_Screen with featured and not featured vouches, a Top_8 section and an Endorsements section on a profile page, the empty state for the owner and for a stranger, and the Preview_Screen of the same page, each in light and dark mode at 360 px and 1440 px. Anything that cannot be reviewed live is reviewed from code and markup tests and said so in the report
    - Fix every Critical and High finding in new commits; save the report and screenshots under `docs/reviews/05-design/`
    - _Requirements: 34.3, 34.4, 34.5_

  - [x] 18.4 Re-run the reviewers after any fix until clean
    - If any fix was made for a Critical or High finding in tasks 18.1 to 18.3, re-run the reviewer concerned, fix again and repeat until none has an open Critical or High finding. Run no reviewer after any other task
    - Then run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`; the advisors still show the Advisor_Baseline
    - Close-out, then `git push`
    - _Requirements: 34.5, 34.6_

- [ ] 19. Pull request
  - [~] 19.1 Open the pull request
    - Push `spec/05-vouches-top8` with every commit staged by path as in `git.md`; open a pull request into `main` titled `Spec 05: Vouches and the Top 8` with the headings **Summary**, **Spec** (link to `.kiro/specs/05-vouches-top8/`), **Tasks completed** (the checklist), **Database changes** (the two migrations `reserve_vouches_handle` and `revoke_vouches_updated_at_select`, the pgTAP edits and `21_vouches_updated_at.test.sql`, advisors at 6 `anon` and 28 `authenticated` plus leaked password protection), **Tests** (every suite and its result; no property tests written or run, with the reason; the signed in e2e skipped with its reason; any demo data skip), **Reviews** (privacy, security and design reports with screenshots) and **Notes** (decisions 017 to 022, the list of every new Swahili string with key and English text for Dominic's review and the open second native speaker check, the Spec 03 preview cap change, and the known limits of the requirements)
    - Use the `gh` CLI or the GitHub MCP tools; never push to `main`
    - _Requirements: 20.4, 34.7_

  - [~] 19.2 **NEEDS DOMINIC:** review and merge, then stop
    - Stop here. Tell Dominic the pull request is ready and ask him to review and merge it with a merge commit (not squash). Do not merge, do not start another spec and do not touch `main`
    - After he merges: delete the branch and update local `main`
    - _Requirements: 34.1, 34.7_

## Notes

- **Close-out for every task:**
  1. Run `npm run typecheck`, `npm test` and `npm run lint`; run `npm run build` when the task adds a route or changes a route list, and `npm run test:e2e` when the task touches routes, the Proxy or a page. Every check must pass. After each task run only that task's test file, and run the whole set once in task 17.
  2. Database tasks also run the pgTAP files they touched and check the advisors (Advisor_Baseline of 6 `anon` and 28 `authenticated` function warnings plus leaked password protection; nothing new).
  3. The build diary hook adds the `DEVLOG.md` entry for each completed task; check it is there. When a numbered group completes, update `PROGRESS.md` with the current task, what changed, blockers and the next step. Commit both as `docs(kiro): log spec 05 task <n>`.
  4. Make the task's named commits, staging each path explicitly with `git add <paths>` and checking `git status` and `git diff --staged` first. One logical change per commit; every commit leaves the project building and its tests passing. A migration and its pgTAP test may share a commit, but only after the migration is applied. Translations are a separate `feat(i18n)` commit.
  5. Push `spec/05-vouches-top8` after each completed task.
  Never commit to `main`, never force push or amend pushed commits, never commit `.env` files.
- **Migration_Workflow:**
  1. `supabase migration new <name>`.
  2. Apply to `pavio` (ref `tmglpalznmyonaynojyy`) with MCP `apply_migration` or `supabase db push --linked`, never to any other project (never `pavio-prod`); stop and ask Dominic if any target differs.
  3. `supabase migration fetch --yes`.
  4. MCP `get_advisors` for security and performance (or `supabase db advisors --linked`).
  5. Regenerate types to a temporary file and compare; overwrite `src/lib/supabase/types.ts` only if the diff is real (the installed CLI formats some types differently, as Spec 02 found). Neither migration of this spec is expected to change the types.
  Never edit an applied migration. No `drop`, `truncate`, unscoped `delete` or `db reset`. Exactly two migrations in this spec; any other migration needs Dominic's agreement and its own pgTAP test first (Req 26.1). Order: reserved handle first, because `(app)/vouches` must not exist before `vouches` is reserved.
- **Route gates come early.** The proxy, network only and robots edits for `/vouches` are done in task 7.1, before the first `/vouches` route exists, so no route is ever served ungated. The profile page `no-store` change stays in task 10.3.
- **Strings.** The vouch error strings are added in task 5.5 with the Error_Map (the tests check that every key exists); all other keys are added together in task 6.1 and checked in 6.2. Dominic reviews the Swahili in task 15, before the pull request.
- **No secret key.** Every Supabase client here is the session client. Nothing in this spec imports `src/lib/supabase/admin.ts` or adds a `NEXT_PUBLIC_` variable. The one off psql scripts of tasks 4.1 and 4.2 read `SUPABASE_DB_URL` from `.env.local` without printing it and are not committed.
- **No property based tests.** Design properties are covered as follows: Property 1 in tasks 9.3 and 9.4; Property 2 in tasks 3.3 (pgTAP), 5.7, 7.2 and 12.1; Property 3 in tasks 5.7, 8.4 and 12.1; Property 4 in tasks 5.4 and 7.4; Property 5 in tasks 9.4, 10.3 and 14.2.
- **Playwright.** Set `E2E_PORT` when port 3000 is busy. Tests that need the demo cast skip with a recorded reason when it is absent. No signed in test exists because the seeded demo emails cannot receive a magic link.
- **Tests are required.** This spec has no optional test sub-tasks, so no task is marked with `*`.
- Tasks run in order, one at a time, because they share one hosted database, one branch, `en.ts`, `sw.ts`, `DEVLOG.md` and `PROGRESS.md`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["2.1"] },
    { "id": 4, "tasks": ["2.2"] },
    { "id": 5, "tasks": ["3.1"] },
    { "id": 6, "tasks": ["3.2"] },
    { "id": 7, "tasks": ["3.3"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2"] },
    { "id": 10, "tasks": ["4.3"] },
    { "id": 11, "tasks": ["5.1"] },
    { "id": 12, "tasks": ["5.2"] },
    { "id": 13, "tasks": ["5.3"] },
    { "id": 14, "tasks": ["5.4"] },
    { "id": 15, "tasks": ["5.5"] },
    { "id": 16, "tasks": ["5.6"] },
    { "id": 17, "tasks": ["5.7"] },
    { "id": 18, "tasks": ["6.1"] },
    { "id": 19, "tasks": ["6.2"] },
    { "id": 20, "tasks": ["7.1"] },
    { "id": 21, "tasks": ["7.2"] },
    { "id": 22, "tasks": ["7.3"] },
    { "id": 23, "tasks": ["7.4"] },
    { "id": 24, "tasks": ["7.5"] },
    { "id": 25, "tasks": ["7.6"] },
    { "id": 26, "tasks": ["8.1"] },
    { "id": 27, "tasks": ["8.2"] },
    { "id": 28, "tasks": ["8.3"] },
    { "id": 29, "tasks": ["8.4"] },
    { "id": 30, "tasks": ["8.5"] },
    { "id": 31, "tasks": ["9.1"] },
    { "id": 32, "tasks": ["9.2"] },
    { "id": 33, "tasks": ["9.3"] },
    { "id": 34, "tasks": ["9.4"] },
    { "id": 35, "tasks": ["10.1"] },
    { "id": 36, "tasks": ["10.2"] },
    { "id": 37, "tasks": ["10.3"] },
    { "id": 38, "tasks": ["11.1"] },
    { "id": 39, "tasks": ["11.2"] },
    { "id": 40, "tasks": ["12.1"] },
    { "id": 41, "tasks": ["12.2"] },
    { "id": 42, "tasks": ["13.1"] },
    { "id": 43, "tasks": ["14.1"] },
    { "id": 44, "tasks": ["14.2"] },
    { "id": 45, "tasks": ["15.1"] },
    { "id": 46, "tasks": ["16.1"] },
    { "id": 47, "tasks": ["16.2"] },
    { "id": 48, "tasks": ["17.1"] },
    { "id": 49, "tasks": ["18.1"] },
    { "id": 50, "tasks": ["18.2"] },
    { "id": 51, "tasks": ["18.3"] },
    { "id": 52, "tasks": ["18.4"] },
    { "id": 53, "tasks": ["19.1"] },
    { "id": 54, "tasks": ["19.2"] }
  ]
}
```
