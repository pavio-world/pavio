# Privacy review: spec 03 view-as

Branch `spec/03-view-as`. Reviewer: privacy-reviewer. Read only: no files changed except this report, no data or schema changed, nothing committed.
Reference: `.kiro/steering/privacy.md`, `.kiro/specs/03-view-as/requirements.md`.

## Verdict

No Critical or High finding. One Medium (design level leak of an author's audience through the Received section), three Low.

## Findings

### Medium

**M1. Previewing as a viewer lets the owner infer who an author's vouch is visible to.**
`private.page_items` (live) returns the `received` section filtered by `private.can_view(v.id, p_viewer)`. `can_view` for a vouch uses the author's audience (`connections` or `circles`). The owner is the subject, so they can already read the vouch, but the preview as connection V shows or hides it depending on whether V is in the author's connections or circles. The owner can step through their connections and learn the membership of another person's private circle. This breaks privacy.md section 5 ("never reveal who else can see an item") and the intent of NQ-1 (the author's audience is not returned).
Code path: `src/features/view-as/queries.ts:18-21`, `src/app/(app)/view-as/page.tsx:62`, `src/features/view-as/section-list.tsx:30`.
Fix options: (a) in a new migration, make `private.page_items` return the `received` section for a simulated viewer other than the owner with the same rows for every non-author viewer (for example only vouches with audience `public`, plus none for others), or (b) accept and record the trade-off in a decision file, because the real page already behaves this way for each real viewer. Needs Dominic's choice. The spec says the preview must match the viewer's real view, so (b) is consistent with the spec but not with rule 5.

### Low

**L1. `public.view_as` accepts any uuid as `p_simulated_viewer`.** Only the app validates it (`src/features/view-as/resolve-viewer.ts:13-16`). A signed in owner calling the RPC directly can pass any profile id, but the rows returned are only the owner's own data, so nothing of another person's leaks. Documented in the spec (Req 6.11). No fix needed.

**L2. Row `details` (storage paths for gallery and story) and `audience` reach the page server side.** `ViewAsRow` carries them (`src/features/view-as/types.ts:11-17`). They stay in server components today (`section-list.tsx`, `generic-card.tsx`). A later renderer marked `"use client"` would serialize them to the browser. Add a note to the registry comment (`src/features/view-as/registry.ts:6`) or strip `details` and `audience` before the render call.

**L3. The chosen viewer's profile id is in the URL (`?viewer=<uuid>`).** The page is `noindex`, `no-store` and robots disallowed. Spec 03 requirement 17.4 allows exactly this. No fix needed.

## Verification of the seven points

**1. What the preview can reveal. Pass (with M1).** The only data call is `rpc("view_as")` (`queries.ts:18`). The page header uses `getPublicProfile` and `getRelationshipCounts` (public columns only, `PUBLIC_PROFILE_COLUMNS` in `src/lib/supabase/columns.ts:2-3`, `page.tsx:63-64`). `getDisplayNames` reads `id, display_name` from `profiles` for ids that appear in returned rows (`queries.ts:39-42`). No second visibility logic in TypeScript: the grouping (`group-rows.ts`, `preview-state.ts`) only groups. Live `public.view_as` passes `p_simulated_viewer` straight to `private.page_items`, and `audience` is returned only when viewer = owner, which the app never selects (the owner is not in the options). Expired stories are removed by `private.can_view` step 4. Silence test and 118 view-as and profile unit tests pass (`npx vitest run src/features/view-as src/features/profiles/public-profile.test.ts --project unit`).

**2. Owner source. Pass.** `getActingContext()` at `page.tsx:30`, owner is `ctx.acting.profileId` (`page.tsx:62,65`, relationships at `:52`). `searchParams` only holds `viewer`. No form or body owner id: the picker form is `method="get"` (`viewer-picker.tsx:28-30`) with one field named `viewer`. The cookie is only a hint: `pickActingProfile` returns a member of `my_profiles()` (`src/features/acting-as/helper.ts`). The database checks `public.acts_as(p_owner_profile_id)` first and raises `PT403 view_as.not_owner` (live definition). The View as link on the page is shown only when `ctx.acting.profileId === profile.id` (`src/app/(public)/[handle]/page.tsx:48-50`) and is passed to `PublicProfile` as `viewAsHref` (`public-profile.tsx`).

**3. Viewer validation before the call. Pass.** `buildViewerOptions` (`options.ts`) keeps accepted connections and, for a business, incoming follows, from `my_relationships(acting)` (`page.tsx:52,58`). `resolveViewer` (`resolve-viewer.ts:7-19`) rejects non strings (including arrays), non uuids (`uuidSchema`) and ids not in the options, and returns the stranger. `simulatedViewerId` gives `null` for the stranger, so an invalid value never reaches `view_as` (`page.tsx:59,62`). The notice is identical for unknown and ineligible ids. Own id and other managed ids are not in the options.

**4. No record created. Pass.** Live definitions (read only `pg_proc` query):

| Function | provolatile | security definer | search_path |
|---|---|---|---|
| `public.view_as(uuid,uuid)` | `s` (stable) | yes | `""` |
| `private.page_items(uuid,uuid)` | `s` | yes | `""` |
| `private.can_view(uuid,uuid)` | `s` | yes | `""` |
| `private.story_label(uuid,uuid)` | `s` | yes | `""` |

`public.view_as` has execute for `authenticated` and `service_role` only (no `anon`). The bodies contain only `select`, no call to `record_profile_view` (which is `v`, volatile, and is not referenced). Application: grep of `src/` finds `record_profile_view` only in generated `types.ts` and the silence test; `src/features/view-as` has no `.insert`, `.update`, `.upsert`, `.delete`, no server action, no `admin` import, no `fetch`. The form is a GET, the relationship button is a disabled stub (`disabled-relationship-button.tsx`), the leave link is an `<a>`.

**5. Private names and circle ids. Pass.** `getPickerCircleData` reads `circles` filtered by owner and `circle_members` for those circles (`picker-data.ts`), under RLS. `buildCircleFilter` turns each circle into `{ key: "c<index>", label, memberIds }` (`circle-filter.ts:3,18-19`): no circle uuid is sent to the browser, `memberIds` hold only profile ids of eligible viewers (already present in the options). The All followers circle uses the translated label, not the stored name. The private name appears only in the picker props, built only for the signed in owner. `ViewAsRow` has no field for a circle id or name (`types.ts`). `view_as` returns none either. The picker is not rendered in the error branch of `failed()`.

**6. Registry and Generic_Card. Pass.** `lookupRenderer` returns `GenericCard` for everything (`registry.ts`). `excerptOf` reads only `details.title`, `caption` or `text` by an allow list, and only when the value is a string (`excerpt.ts:4-13`); non content rows use `row.body`. `GenericCard` prints the type name, date, an optional who line, the excerpt and the story label as React text (`generic-card.tsx:29-45`): no storage path, no signed URL, no raw `details`, no HTML, no `audience`, no `dangerouslySetInnerHTML`. Story labels come only from `story_label_kind` and `story_label_text` (`story-label.ts`).

**7. Picker built only for the owner. Pass.** The page always previews `acting.profileId`; options, circles and members are all derived from the acting profile and read under RLS. A non owner never reaches the screen with another profile, and a signed out visitor is redirected by `proxy.ts` (`/view-as` in `APP_ROUTES`), with `no-store`, network only service worker rule and robots disallow (tests in `proxy.test.ts`, `network-only.test.ts`, `robots.test.ts`).

## What was checked

Spec requirements 2, 3, 4, 5, 6, 8, 10, 11, 17; code listed in the task; live function definitions and grants through a read only `psql` `select` on `pg_proc` (the Supabase MCP tool was not available in this session, so `SUPABASE_DB_URL` from `.env.local` was used, values not printed); view-as unit tests.

## Not checked, and rules with no test

- `supabase test db --linked` and property tests were not run: this spec adds no migration, policy or `can_view` change.
- No pgTAP test asserts `provolatile = 's'` for the four functions above. Add one (a `select is(provolatile, 's', ...)` over `pg_proc`) so a later migration cannot make them volatile.
- No test covers M1 (viewer dependent visibility of `received` vouches).
- The Playwright suite was not run.

## Re-run after fix (task 15.4)
Scoped re-check. The diff from the previous report to HEAD under `src/` and `supabase/` is one Tailwind class (`dark:text-link-on-dark`) in `src/features/view-as/preview-banner.tsx` (commit 06542c1). It changes no query, route, header, input handling, policy, function or migration. Nothing new is introduced. No open Critical or High.
