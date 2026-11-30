# Privacy review: Spec 00 database foundation (task 47.1)

Reviewer: privacy-reviewer agent. Branch `spec/00-database-foundation`. Read-only review of all migrations, policies, SQL functions, the seed and the test harness, with read-only catalog queries against `pavio`.

**Verdict:** no Critical findings. One High (fixed). Four Medium and five Low, listed below for Dominic's decision.

## Confirmed clean
- RLS is on for every `public` table. Exactly four tables have RLS and no policy: `app_settings`, `relationships`, `reserved_handles`, `search_appearance_marks`. None has a grant to `anon`, `authenticated` or `PUBLIC`, so they are closed on purpose (decision 003). Access is through RPCs and security definer triggers.
- Every security definer function sets `search_path`. Execute grants: `anon` 6, `authenticated` 27, `PUBLIC` none. This matches the advisor baseline. `private` schema is not usable by API roles.
- `private.can_view` is the only visibility decision. The public wrapper ignores a viewer the caller does not act as. Expired items are visible to the owner only.
- Circle membership is silent: `circles` and `circle_members` are readable by the owner only, `groups.circle_id` is hidden, `story_label` never returns the private name, notifications carry no previews.
- Every write checks `acts_as`. Column grants block edits to `expires_at`, `owner_user_id` and similar.
- The secret key appears only in `supabase/seed/` and `.env.example`. The seed refuses to run against any project but `pavio`. Tests roll back.
- Storage: two buckets, image types only, write policies need `acts_as` of the first path folder, private reads go through `content_items` RLS.

## Findings
| ID | Severity | Finding | Status |
|---|---|---|---|
| H-1 | High | An API caller could post an item into any group's audience without being the owner or a member (`content_items_before_write`). | **Fixed** in `20261130164336_fix_content_group_membership.sql`. The trigger now raises `PT403 content.group_not_member` for API callers. Tested in `16_stretch.test.sql` (non member rejected, member and owner allowed). |
| M-1 | Medium | Vouch default audience is `public`, product.md says connections. Deliberate (NQ-2, requirements 684, 701), keeps Search_Trust meaningful. | Dominic to decide: edit product.md or change the default. |
| M-2 | Medium | `search_directory` is granted to `anon` and records appearances, so anonymous calls can inflate the "appeared in search" count. | Open. Dedupe or rate-limit later. |
| M-3 | Medium | A subject always sees a vouch about them, whatever audience the author chose (OQ-8, matches product.md). | Documented. The UI must tell the author. |
| M-4 | Medium | Private storage reads depend on `content_items` RLS, not a direct `can_view` call. No leak today. | Keep in mind when the `content_items` select policy changes. |
| L-1 | Low | A group owner can add any profile as a member without consent. `add_profile_manager` likewise. | Open. |
| L-2 | Low | `relationship_counts` is public (requirement 8.24). | Confirm product intent. |
| L-3 | Low | Search trust counts only public featured vouches. | Document. |
| L-4 | Low | Storage objects are not cleaned when items are deleted or stories expire. | Plan a retention job. |
| L-5 | Low | Chat tables have no writers yet (stretch). | Not a leak. |

## Verification after the fix
- pgTAP: all 17 files pass (run in three groups to avoid the pooler circuit breaker). 16_stretch gained 4 assertions.
- Security advisor: only the baseline (6 `anon`, 27 `authenticated` function warnings and leaked password protection). Types unchanged. `npm run typecheck` clean.
- Property suite not run: no policy, `can_view` or relationship rule changed. The migration changes one insert-time trigger for API callers; property fixtures insert as the trusted owner.

## Not checked
The review did not run any tests, did not read every test body line by line, and `view_as` accepts any profile id as the stand-in viewer (the UI must offer sensible viewers).
