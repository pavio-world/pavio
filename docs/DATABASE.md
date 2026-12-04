# Pavio: database

The database is the backend. This is a readable map of what spec 00 built. The authority is the migrations in `supabase/migrations/` and the design in `.kiro/specs/00-database-foundation/design.md`. If this file disagrees with them, they win. Then fix this file.

Hosted Supabase project `pavio`. Never guess a column name: read the migration or `src/lib/supabase/types.ts` first.

## Conventions

- `uuid` primary keys (`gen_random_uuid()`), `created_at` and `updated_at` timestamps, snake_case, plural table names.
- Row Level Security on every table, policies in the same migration as the table. Four tables (`app_settings`, `relationships`, `reserved_handles`, `search_appearance_marks`) have RLS on and no policies, so the API cannot read or write them directly. They are closed on purpose (decision 003) and reached only through the functions below. Checked against the live database: none has a grant to `anon` or `authenticated`.
- Fixed values use Postgres enums. Content details that vary by type go in `content_items.details` (jsonb).
- Private helpers live in the `private` schema and are not callable through the API.

## Enums

- `profile_type`: person, business
- `relationship_type`: connection, follow. `relationship_status`: pending, accepted, declined
- `audience`: public, connections, circles, group
- `content_type`: writing, gallery, status, story
- `dot_colour`: terracotta, cherry, mustard, jade, lagoon, violet
- `story_label_kind`: member_label, only_for_you, shared_with_you
- `manager_role` and `notification_type` also exist. See the enum migration.

## Tables by area

| Area | Tables |
|---|---|
| Profiles | `profiles`, `business_details`, `profile_managers`, `languages`, `reserved_handles`, `app_settings` |
| Legal | `terms_acceptances` (added by spec 01, 26 tables in total) |
| Relationships | `relationships` (one table, type and status) |
| Circles | `circles`, `circle_members`, `item_circles` |
| Content | `content_items`, `vouches` (own table, see decision 001), `story_views` |
| Signals | `notifications`, `profile_views`, `search_appearances`, `search_appearance_marks` |
| AI and integrations | `ai_usage`, `lastfm_links` |
| Stretch | `groups`, `group_members`, `conversations`, `conversation_members`, `messages`, `message_translations` |

## Terms acceptances

`terms_acceptances` records which version of which document a login accepted. It is keyed by login, not profile, because acceptance happens before a profile exists.

- Columns: `id` (uuid, primary key), `user_id` (references `auth.users`, on delete cascade), `document_name`, `document_version`, `accepted_at` (default now) and `created_at`.
- Constraints: `terms_acceptances_name_valid` (`document_name` is `terms` or `privacy`) and `terms_acceptances_uq` unique on (`user_id`, `document_name`, `document_version`). Index on `user_id`.
- RLS is on. `authenticated` has `select` and `insert` only, and `anon` has nothing. Policies `terms_acceptances_authenticated_select` and `terms_acceptances_authenticated_insert` both check `(select auth.uid()) = user_id`. There is no update or delete policy, so a record cannot be changed or removed by the user.
- Tests: `supabase/tests/17_terms_acceptances.test.sql`.

## Reserved handles

`reserved_handles` holds 36 words. Spec 02 added `connections` and `business` (migration `reserve_connections_and_business_handles`). Spec 06 added `write` and `gallery` (migration `reserve_write_gallery_handles`).

Ten were added in spec 01 because they are top level routes or public file names: `onboarding`, `offline`, `home`, `manifest`, `robots`, `sitemap`, `icons`, `favicon`, `brand` and `serwist`. Every new top level route or public file needs a new migration that reserves its name. `src/lib/supabase/reserved-handles.test.ts` fails if one is missing.

## Business creation (spec 02)

- Migration `create_business_function` adds `create_business`, a security definer function (`search_path = ''`). It checks that the caller acts as a person profile, validates the fields, and creates the `profiles` row, the `business_details` row and the `profile_managers` row together. A login may have at most 10 businesses.
- Migration `close_direct_business_insert` changes the policy `profiles_authenticated_insert` to `with check ((select auth.uid()) is not null and type = 'person')`. An insert policy cannot see the acting profile, so business rows can only come from `create_business`.
- Tests: `18_create_business.test.sql` (46 checks), `19_profiles_insert_policy.test.sql` (9 checks), `20_circle_silence.test.sql` (8 checks).

## Status (the Update), spec 06
Migration `20261202222455_status_photo_place_expiry.sql` reverses Spec 00 requirement 11.14 for `status` only.
- Constraint `content_items_expiry_by_type` replaces `content_items_story_expiry`: a story must have `expires_at`, a status may, every other type must not.
- `private.status_expires_at(created_at, details)` maps `details.expires_in` (`24h`, `3d`, `1w`, `2w`) to an expiry. No `expires_in` means no expiry. Stories keep a fixed 24 hours.
- `private.content_items_before_write` sets `expires_at` on insert. The API cannot write or extend it (no column grant, and an API update keeps the old value). Trusted callers (seed, tests) may back-date.
- `private.content_details_valid` lets a status carry `image_path` (kind `status`, three part path), `place` (1 to 80 characters) and `expires_in`. `image_path` is still refused on `writing`.
- `private.media_kind_allowed` allows kind `status` in `private-media`, not in `public-media`. Storage select policies are unchanged. They already follow `can_view`, so an expired status photo is readable only by its owner.
- No cleanup job: an expired row stays, hidden by `can_view`. Test: `22_status_photo_place_expiry.test.sql` (43 checks).
## Functions the app calls

Everything the app does with private data goes through these, not through ad hoc queries.

- **Visibility:** `can_view` (the single decision), `view_as`, `page_items`, `story_label`, `item_audience`.
- **Acting as:** `acts_as`, `my_profile_ids`, `my_profiles`, `add_profile_manager`, `remove_profile_manager`, `create_business` (the only way to create a business page: checks `acts_as`, person only, at most 10 businesses per login).
- **Relationships:** `request_relationship`, `respond_to_connection`, `remove_relationship`, `my_relationships`, `relationship_counts`.
- **Content and vouches:** `create_content_item`, `set_item_audience`, `create_vouch`, `set_top8`, `my_received_vouches`.
- **Vouches column grant:** `anon` and `authenticated` may select only `id, author_profile_id, subject_profile_id, body, top8_position, created_at` on `vouches`. `audience`, `hidden_by_subject` and `updated_at` are not granted (`updated_at` was revoked by `20261202152255`, so an author cannot detect a hide by the subject). The `vouches_set_updated_at` trigger still maintains the column. That migration changes a column privilege, not a policy, guard or function, so no property test is required.
- **Signals and search:** `record_profile_view`, `search_directory`.
- **AI:** `ai_can_call`, `ai_record_call` (the second is service role only).

Helpers such as `is_profile_owner`, `in_group`, `in_conversation`, `group_linked_circle` and `try_uuid` also exist in the `public` schema. This list is not complete. A function's grants in its migration are the truth about who may call it.

## Storage

Buckets `public-media` and `private-media`, with policies that check the owning profile folder. Details in `docs/SECURITY.md`.

## Scheduled work

`pg_cron` runs a weekly search summary. `pg_trgm` powers search. `pgtap` is enabled for tests.

## Decisions

See `docs/decisions/`: 001 vouches in their own table, 002 `can_view` core and wrapper, 003 relationships through RPC, 004 minimum age is 18, 007 TypeScript 5.9.3, 008 Serwist through `@serwist/turbopack`.

## How to change the database

1. `supabase migration new <name>`, then apply it through the Supabase MCP, or with `supabase db push --linked`.
2. Enable RLS and add policies in the same migration. Revoke grants that are not needed.
3. `supabase migration fetch --yes`, then run the security advisor. It must show only the expected baseline (the 6 `anon` and 28 `authenticated` function warnings and leaked password protection). Fix anything new.
4. Regenerate types, add or update the pgTAP file in `supabase/tests/`, and commit (see `git.md`).

## Seed and tests

- Demo data: `supabase/seed/` (invented people only). `npm run seed` then `npm run seed:verify`.
- Tests: pgTAP in `supabase/tests/` (`supabase test db --linked`), property tests in `tests/property/` (slow, run only when privacy rules change).

## Mutual connections and chat start (4 Dec 2026)

* `mutual_connections(p_viewer, p_other)`: signed in only; ids connected to both. The caller must act as `p_viewer`.
* `start_conversation(p_from, p_to)`: signed in only; accepted connections only; returns the existing two person conversation or creates one.
* `messages` is published to Realtime; Row Level Security applies to subscribers. No screen uses these yet.
