# Implementation Plan: Writing, Gallery and Status (Spec 06)

## Overview

TypeScript on Next.js and Supabase. The order follows the brief: branch check, reserved handles migration, the Expiry_Migration with its pgTAP file (stop for Dominic first), pure logic, storage helpers and signed URLs, actions, the Update screen, writing, gallery, renderers and registry, profile tabs and caching, navigation, translations, tests, documents, reviews, pull request.

Conventions that apply to every task:

- Each core task ends with `npm run typecheck` and `npm test` clean (plus lint when UI changes), then one atomic Conventional Commit staged by path (git.md), then a short `DEVLOG.md` entry (structure.md rule 5). Push the branch `spec/06-writing-gallery-status` after each top-level task.
- Every UI task adds its English and Swahili keys together as it goes; task 15 audits and lists them.
- Property tests are fast-check files next to the code (`*.property.test.ts`, run by `npm test`). **Do not run `tests/property/` anywhere in this spec.**
- Tasks marked **(Dominic)** stop and wait for him. Never edit `.env` files, never touch a migration already applied, never run `supabase db reset --linked`.

## Tasks

- [x] 1. Branch check and baseline
  - [x] 1.1 Confirm Spec 05 is merged and record the baseline
    - Check with git that Spec 05 is merged into `main`. If not, STOP and tell Dominic (Requirement 20.1).
    - Confirm branch `spec/06-writing-gallery-status` is checked out; do not create or change branches here.
    - Run `npm run build` and save the route table with first load JS per route to a scratch note for the bundle comparison in task 17.6.
    - _Requirements: 20.1, 4.8_

- [x] 2. Reserved handles migration
  - [x] 2.1 Reserve `write` and `gallery`
    - `supabase migration new reserve_write_gallery_handles`; insert the two words into `public.reserved_handles`.
    - Extend the word lists in `supabase/tests/01_schema.test.sql` and `supabase/tests/17_terms_acceptances.test.sql` to 36 words (counts and comments).
    - Add the test "covers the write and gallery route folders" to `src/lib/supabase/reserved-handles.test.ts`.
    - Apply the migration, run pgTAP files 01 and 17, run `reserved-handles.test.ts`. Commit `db(profiles): reserve write and gallery handles`.
    - _Requirements: 14.3, 14.4, 14.5_

- [x] 3. Expiry_Migration (status photo, place, expiry, storage kind)
  - [x] 3.1 Write the migration and pgTAP file 22, without applying
    - Create `supabase/migrations/<timestamp>_status_photo_place_expiry.sql` per design section 1: replace `content_items_story_expiry` with `content_items_expiry_by_type`; add `private.status_expires_at`; update `private.content_items_before_write` (story 24 hours, status from `details.expires_in`, API update keeps old `expires_at`); extend `private.content_details_valid` for `status` (`image_path` kind `status`, `place` 1 to 80, `expires_in` in `24h|3d|1w|2w`); add `status` to `private.media_kind_allowed` for `private-media`. Keep `image_path` refused on `writing`. Header comment records that it reverses Spec 00 Requirement 11.14 for `status`.
    - Create `supabase/tests/22_status_photo_place_expiry.test.sql` covering every case listed in design section 1 (each preset interval, no duration, 30d/0h/number refused, story still 24 hours, API cannot write or extend `expires_at`, wrong folder or kind or empty file part refused, place bounds, `image_path` on writing refused, expired Update visible only to owner through `can_view`, `page_items`, `view_as`, storage select for connection, stranger, anon and after expiry, `status` upload allowed in `private-media` and refused in `public-media`, no notification rows created). Roll back, leave no data.
    - Do NOT apply. Commit the two files only after 3.3 passes (keep them uncommitted until then).
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.12, 18.2_

  - [x] 3.2 STOP: show Dominic the migration plan and wait for approval **(Dominic)**
    - Present the seven-step plan from design section 1 and the pgTAP coverage list in plain language, and the one decision it reverses (Requirement 11.14 for `status`).
    - Do not run `apply_migration` or `db push` until Dominic says yes. If he changes the plan, edit 3.1 files first.
    - _Requirements: 7.11_

  - [x] 3.3 Apply, verify and commit
    - Apply with Supabase MCP `apply_migration` (or `supabase db push --linked`), then `supabase migration fetch --yes`.
    - Run pgTAP files 01, 07, 11, 15, 17 and 22 in groups (pooler circuit breaker note in AGENTS.md); files 07, 11 and 15 are re-run, not edited.
    - Run the security and performance advisors; only the baseline (6 `anon`, 28 `authenticated`, leaked password) may remain, anything new is a finding to record.
    - Regenerate `src/lib/supabase/types.ts`. Commit `db(content): allow status photo, place and expiry` (migration, pgTAP file, types).
    - _Requirements: 7.10, 7.12, 19.3, 19.8_

- [x] 4. Checkpoint - database
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Pure logic (no React, no I/O)
  - [x] 5.1 Content_Schema in `src/features/content/schema.ts`
    - `cleanLine`, `cleanText` (code point lengths via `Array.from`), `postSchema`, `photoSchema`, `updateSchema` (one grapheme emoji, place, presets, audience, circle ids), `idSchema`, and `readPostForm`, `readPhotoForm`, `readUpdateForm` that read known keys only.
    - _Requirements: 1.2, 1.3, 1.4, 5.4, 8.1, 8.2, 16.1_

  - [ ]* 5.2 Write property test for bounded, stable cleaning
    - **Property 1: Cleaned text is within bounds and stable**
    - **Validates: Requirements 1.2, 1.3, 1.4, 5.4, 8.1, 8.2, 16.1**

  - [ ]* 5.3 Write property test for the emoji field
    - **Property 2: An emoji field holds exactly one grapheme**
    - **Validates: Requirements 8.2**

  - [x] 5.4 Expiry and Update logic
    - `expiry.ts`: `EXPIRY_PRESETS`, `expiresInOf`, `PRESET_MS`, `timeLeft`.
    - `update-logic.ts`: `planUpdateSave`, `planUpdateClear`.
    - _Requirements: 8.3, 8.4, 9.1, 9.2, 9.3, 9.7_

  - [ ]* 5.5 Write property test for expiry presets
    - **Property 3: Every expiry preset stays within 14 days**
    - **Validates: Requirements 7.4, 9.1**

  - [ ]* 5.6 Write property test for replace planning
    - **Property 5: Replacing an Update never deletes the file the new row uses**
    - **Validates: Requirements 4.6, 8.3, 8.4, 9.7**

  - [x] 5.7 Image helpers in `src/features/content/image.ts`
    - `LIMITS` (3.5 MB upload, 40,000,000 pixels), `targetEdge`, `sniffImage` (signature bytes only), `newObjectName(profileId, kind)` with a generated uuid name.
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 9.6_

  - [ ]* 5.8 Write property test for byte sniffing
    - **Property 6: Image type is decided by the bytes alone**
    - **Validates: Requirements 4.1, 4.2**

  - [x] 5.9 View models, tabs and media paths
    - `view-models.ts`: `toPostCard` (160 code point excerpt, allow list of `details` keys), `toPhotoTile`, `toUpdateCard` (`isOwner = audience !== null`; time left and "Expired" only for the owner).
    - `profiles/tabs.ts`: `TAB_KEYS`, `parseTab`, `parseAll`, `TAB_SECTIONS`.
    - `profiles/media-paths.ts`: `pathsToSign(rows)` for `gallery` and `status` rows only, three part paths only.
    - _Requirements: 3.4, 6.1, 6.2, 6.7, 10.2, 10.6, 11.2, 11.4_

  - [ ]* 5.10 Write property test for time left and owner-only display
    - **Property 4: Time left is derived only from the expiry and the owner**
    - **Validates: Requirements 9.3, 9.5, 10.6**

  - [ ]* 5.11 Write property test for tab parsing
    - **Property 9: Any tab value resolves to one of the four tabs**
    - **Validates: Requirements 11.2, 11.4**

  - [ ]* 5.12 Write property test for signed URL paths
    - **Property 8: Signed URLs are made only for displayed Photo and Update rows**
    - **Validates: Requirements 6.1, 6.2, 6.7**

  - [x] 5.13 Error_Map content scope
    - Add the `"content"` scope to `mapDbError` in `src/lib/supabase/errors.ts` with the rows in design section 10 and the six `content.error.*` keys (en and sw).
    - Extend `errors.test.ts` with one row per case.
    - _Requirements: 8.8, 16.4_

  - [ ]* 5.14 Write unit tests for the pure files
    - Concrete cases for schema bounds and control characters, `expiresInOf`, `timeLeft`, `planUpdateSave`/`planUpdateClear`, `sniffImage` with real minimal files, the view models, `parseTab`/`parseAll`.
    - _Requirements: 19.1_

- [x] 6. Image pipeline, storage helpers and signed URLs
  - [x] 6.1 Upload pipeline with `sharp`
    - Add `sharp` `^0.35.6` to `package.json` dependencies (Dominic confirms the dependency and the browser downscale change in the PR, design Dominic_Steps 2).
    - Check the Next 16 name of the server action body limit option and the current Vercel body limit; set `next.config.ts` accordingly (design: 4 MB) and record the result for decision 023.
    - `image-pipeline.ts` (server only): `processImage(bytes, { maxEdge })` with `.rotate()`, `.resize({ fit: "inside", withoutEnlargement: true })`, `.webp({ quality: 82 })`, `limitInputPixels`, no metadata kept; decode errors map to the bad image message, logging the error name only.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.8, 9.6_

  - [ ]* 6.2 Write property test for metadata removal and size
    - **Property 7: A processed image has no metadata and fits the target**
    - **Validates: Requirements 4.3, 4.4, 9.6**

  - [x] 6.3 Storage helpers and `signPageMedia`
    - `storage.ts` (server only, takes the request's Server_Client): `uploadImage` (`upsert: false`, `image/webp`, `cacheControl: "300"`), `removeFiles`, `publicUrl`, `signUrls` (one `createSignedUrls(paths, 300)`, failures map to `null`), `removeUnreferenced` (owner folder, older than one hour, limit 100).
    - `profiles/page-media.ts`: `signPageMedia(rows)` using `pathsToSign`. No admin client, no secret key.
    - _Requirements: 4.5, 4.6, 5.9, 5.10, 6.1, 6.2, 6.3, 6.4, 6.5, 9.8, 17.5_

  - [x] 6.4 Client form pieces
    - `client-resize.ts` (canvas downscale to the target edge, WebP 0.82, JPEG fallback, refuse above 3.5 MB), `upload-form.tsx` (`accept="image/jpeg,image/png,image/webp"`, progress, blocks a second submit), `audience-fields.tsx` (public, connections default, circles from `{ id, label }` props, at least one circle required).
    - Add the related strings in en and sw.
    - _Requirements: 4.9, 5.2, 5.3, 8.5, 16.5_

- [x] 7. Content_Queries and Content_Actions
  - [x] 7.1 Queries in `src/features/content/queries.ts`
    - The only file that names `content_items`: `getPostById`, `getMyPostForEdit`, `getMyPhotos` (24 per page), `getMyStatus`, `getPhotoAudiences` (one `item_audience` call per id). No read of `item_circles`, `private_name` or member labels.
    - _Requirements: 2.4, 3.4, 5.1, 5.6, 17.2, 17.3, 17.4_

  - [x] 7.2 Post actions
    - In `actions.ts` (`"use server"`): `createPost`, `updatePost`, `deletePost` per design section 9. Zod first, `getActingContext()`, cover through the pipeline into `public-media`, `create_content_item`, remove the new cover on failure, remove the old cover only after success, `mapDbError(error, "content")`, `logDbError` with code only, `revalidatePath`. Same generic not-found result for missing and not-owned items. No notification.
    - _Requirements: 1.1, 1.2, 1.6, 1.7, 1.8, 3.1, 3.2, 3.3, 3.6, 16.1, 16.2, 16.3, 16.4_

  - [x] 7.3 Photo actions
    - `uploadPhoto`, `updatePhoto` (caption, then `set_item_audience` in one call), `deletePhoto` (row first, file after, a failed file removal is logged by name and still returns ok), then `removeUnreferenced`.
    - _Requirements: 4.5, 4.6, 4.7, 5.5, 5.7, 5.9, 5.10, 16.1, 16.2_

  - [x] 7.4 Update actions
    - `saveUpdate` (one `create_content_item` for `status` with `expires_in`; the trigger replaces the old row; remove the old file after success and the new file on failure through `planUpdateSave`) and `clearUpdate` (`planUpdateClear`). No direct write of `expires_at`.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.7, 9.2, 9.7, 16.1, 16.2_

  - [ ]* 7.5 Write unit tests for the actions with a mocked client
    - New file removed when the RPC fails, old file removed after success, another profile's id refused with the generic message, no secret key import, no notification call.
    - _Requirements: 1.7, 3.3, 4.6, 8.3, 9.7, 19.1_

- [x] 8. Checkpoint - logic and actions
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Renderers and the shared section list
  - [x] 9.1 Display components
    - `post-card.tsx`, `photo-tile.tsx`, `update-card.tsx` (pure, props in, markup out, text rendered as text, no `dangerouslySetInnerHTML`, private images with `unoptimized` or plain `<img loading="lazy">`, `<Link prefetch={false}>`), and client `photo-tile-dialog.tsx` (native `dialog`, keyboard closable, placeholder on image error).
    - _Requirements: 3.4, 3.5, 6.5, 6.6, 6.8, 6.10, 10.2, 10.4, 17.1_

  - [x] 9.2 `groupRows`, `SectionList`, `RendererProps` and `RENDERERS`
    - `groupRows` gains `writing`, `gallery`, `status` groups (one pass, no row added, changed or reordered).
    - `SectionList` gains the three section keys, `media` and `now` props, `bare` for `status`, a grid class for `gallery`. `RendererProps` gains optional `imageUrl` and `now`. `RENDERERS` gains `writing`, `gallery`, `status`. Stories stay on the Generic_Card. The view as silence test must keep passing (no reads, writes or fetch in these files).
    - Update `group-rows.test.ts`, `section-list.test.ts`, `registry.test.ts` in place.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 10.5_

  - [ ]* 9.3 Write property test for rendering exactly the returned rows
    - **Property 10: The page renders exactly the rows the Database returned**
    - **Validates: Requirements 6.7, 10.3, 11.6, 12.5**

- [x] 10. Update screen
  - [x] 10.1 Update_Control on `/edit` and `/business/edit`
    - `update-control.tsx` in its own form under anchor `#update`: text, emoji, place, photo, audience (default connections, one line "People outside this audience will not see your Update."), presets as radios (24 hours selected), Save, summary with time left or "Expired", Clear, "Set a new Update". Touch targets `min-h-11`. Circles from `listCircles(acting)` passed as `{ id, label }`.
    - Plain text Update works first; photo and place are the first things cut.
    - _Requirements: 8.1, 8.5, 8.6, 9.1, 9.3, 9.5, 10.6_

- [x] 11. Writing
  - [x] 11.1 Editor routes `/write` and `/write/[id]`
    - `post-form.tsx`, `src/app/(app)/write/page.tsx`, `src/app/(app)/write/[id]/page.tsx`. Title, body, optional cover, no audience control. Edit page with delete behind a ConfirmDialog; a bad, missing or foreign id calls `notFound()`. No `loading.tsx`.
    - _Requirements: 1.1, 1.5, 1.6, 1.9, 3.1, 3.2, 3.3, 3.6_

  - [x] 11.2 Post_Page `/p/[id]`
    - `src/app/(public)/p/[id]/page.tsx`: `z.uuid()` else `notFound()`, `getPostById`, `getCardProfiles([owner])`; missing post, non writing id, bad id and missing author give the identical 404. Title, author link, date, cover, body with `white-space: pre-wrap`. `robots: { index: false, follow: false }`. No `loading.tsx`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 13.4_

- [x] 12. Gallery
  - [x] 12.1 Gallery_Screen `/gallery`
    - `src/app/(app)/gallery/page.tsx` and `photo-list.tsx`: upload form, newest first (24 per page, `?page=`), per photo caption and audience editing in a native `<details>`, delete behind a ConfirmDialog. Circle choices from `listCircles(acting)` as `{ id, label }`; audiences read only through `getPhotoAudiences`. Nothing shown to anyone but the owner about circles.
    - _Requirements: 4.9, 5.1, 5.2, 5.3, 5.5, 5.6, 5.7, 5.8, 5.9_

- [x] 13. Profile page tabs, sections and caching
  - [x] 13.1 Tab components and `ProfileSections`
    - `profile-tabs.tsx` (labelled `<nav>`, `<Link prefetch={false}>`, `aria-current="page"`, `min-h-11`), `about-panel.tsx` (bio and tags moved out of `ProfileHeader`), `profile-sections.tsx` (Update card, nav, panel, stories group; gallery cap 6, 60 with `all=1`, See all link; one neutral line for any empty tab, owner add prompts only when `owner` is set). Update `ProfileHeader` and its tests.
    - _Requirements: 6.7, 6.8, 6.9, 6.11, 10.1, 10.4, 11.1, 11.2, 11.3, 11.5, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.14, 11.15_

  - [x] 13.2 Wire the page and the View as preview
    - `/[handle]/page.tsx` and `/view-as/page.tsx` both call `getPageRows` once, `groupRows`, `signPageMedia`, then render `ProfileSections` (page passes `?tab` and `?all`; preview keeps `viewer`). A prefetch request returns the header only, no rows, no signing. Missing and hidden handles keep the same 404 as before. Update `public-profile.test.ts`.
    - _Requirements: 11.6, 11.13, 12.2, 13.3, 17.2_

  - [x] 13.3 Proxy, network-only, robots and tests
    - `proxy.ts`: add `/write` and `/gallery` to `APP_ROUTES`; add `isPostPath` (`/^\/p\/[^/]+$/`) giving `Cache-Control: private, no-store` without a signed out redirect. `network-only.ts`: add `/write`, `/gallery`, `/p`. `robots.ts`: disallow `/write`, `/gallery`. Add a case per route to `proxy.test.ts`, `network-only.test.ts`, `robots.test.ts`.
    - _Requirements: 13.1, 13.2, 13.5_

- [x] 14. Navigation
  - [x] 14.1 "More" menu in the shell
    - Nav becomes Connections, Circles, Vouches, Search, More. More is a native `<details>` with `key={pathname}` holding Gallery, Write, Edit and the Notifications placeholder, `prefetch={false}`, `min-h-11`. Check at 360 px.
    - _Requirements: 14.1, 14.2_

- [x] 15. Translations
  - [x] 15.1 Audit parity and list the new Swahili strings
    - Confirm every new key exists in `en.ts` and `sw.ts` (families in design section 16) and the parity hook passes. Post text, captions, place and Update text are never passed to `t()`.
    - Write the full list of new Swahili strings into the `DEVLOG.md` entry and keep it ready for the PR description.
    - _Requirements: 15.1, 15.2, 15.3_

  - [x] 15.2 Swahili review **(Dominic)**
    - Give Dominic the list and wait for corrections; apply them. The second native speaker check in `docs/LEGAL.md` stays open for launch.
    - _Requirements: 15.2, 15.4_

- [x] 16. Checkpoint - features complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 17. Tests and verification
  - [x] 17.1 Silence_Test
    - `src/features/content/silence.test.ts` scanning `src/features/content`, the listed `src/features/profiles` files, `src/app/(app)/write`, `src/app/(app)/gallery`, `src/app/(public)/p` for every forbidden pattern in design "Silence_Test": `content_items` outside `queries.ts` and `actions.ts`, `can_view`, `page_items` outside `page-rows.ts`, `item_circles`, `private_name`, member label words, `notifications`, admin client or `admin`, `NEXT_PUBLIC_`, `@/features/circles` under `src/features/content`, `dangerouslySetInnerHTML`, `createSignedUrl` outside `storage.ts`, `<Image` without `unoptimized`, `/_next/image` next to a private path, `console.*` printing content or ids, `<Link` without `prefetch={false}`. Confirm the view as silence test still passes.
    - _Requirements: 12.3, 17.1, 17.2, 17.3, 17.5, 17.6, 18.1, 19.2_

  - [x] 17.2 Demo content list **(Dominic)**
    - Check whether the seed already has Amina with a Post (cover), an Update (text, place, photo, 1 day) and three Photos (public, connections, circle "the cabal" with Brian a member). List exactly what is missing and the invented or licence free images needed, then STOP and ask before touching `supabase/seed/`. Give numbered steps for what only Dominic can do. Never print a credential.
    - _Requirements: 21.1, 21.3, 21.4_

  - [x] 17.3 Extend the seed (only after Dominic approves)
    - Add the approved content under `supabase/seed/`. Do not run it against the hosted project; ask Dominic to run `npm run seed` then `npm run seed:verify`.
    - _Requirements: 21.1, 21.2, 21.3_

  - [x] 17.4 Hosted storage checks with cleanup
    - Script (reads `.env.local` without printing it, temporary data only): `status` upload to `private-media` allowed; wrong bucket or kind refused; another profile's folder refused; connections only signed URL works for a connection and fails for a stranger; signed URL of an expired Update photo fails; signed URL fails after 300 seconds; a deleted item's file is gone; `removeUnreferenced` removes an unreferenced file. Delete all temporary data afterwards, report the result, and record the upload size limit finding for decision 023.
    - _Requirements: 19.4, 6.3, 6.4_

  - [x] 17.5 Playwright smoke tests (360 px and 1440 px)
    - Signed out `/write`, `/write/<id>`, `/gallery` redirect to `/sign-in?next=...` with `Cache-Control: private, no-store`; `/p/<missing>`, a non writing id and a bad id give the same 404 and body; a seeded public post opens signed out; a signed out profile shows only public sections and all four tabs; tab links carry `?tab=` and `aria-current`; unknown `?tab=` shows About; the service worker caches no new route or `/object/sign/` URL. Signed in flow only with a seeded demo login that exposes no secrets, otherwise record the skip and reason.
    - _Requirements: 19.5, 19.6_

  - [x] 17.6 Full verification run
    - `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (compare with the task 1.1 baseline: `/[handle]` client JS grows by under about 3 kB gzipped, new routes below `/vouches/new`, `grep -rl sharp .next/static` returns nothing, record the `@img/sharp-*` install size), `npm run test:e2e`, `supabase test db --linked` in groups, advisors. Record numbers for decision 023. Do NOT run `tests/property/`.
    - _Requirements: 4.8, 19.7, 19.8_

- [x] 18. Documents
  - [x] 18.1 Decision files 023 to 028
    - 023 upload pipeline and image library; 024 post route `/p/<id>`, `write` and `gallery` routes; 025 Update expiry, photo and place (reverses Spec 00 Requirement 11.14 for `status`, no scheduled cleanup); 026 signed URLs and caches; 027 profile tabs and shared `ProfileSections`; 028 owner gallery reads.
    - _Requirements: 20.3_

  - [x] 18.2 Update project documents
    - `docs/ARCHITECTURE.md` (routes, three renderers, upload and signed URL path), `docs/SECURITY.md` (new routes, upload checks, EXIF removal, signed URLs, silence rules), `docs/DATABASE.md` (the two migrations), `docs/LEGAL.md` (posts, photos and Updates are user content under the existing abuse and reporting gap; recommend a Terms line about uploads, do not edit the Terms), `docs/future-features.md` (blogging entries per Dominic's decision; add "Profile page layout polish" listing each mockup part and what it needs), `PROGRESS.md`, `DEVLOG.md`; `AGENTS.md` only if a command changed.
    - _Requirements: 18.4, 20.2, 20.6_

- [x] 19. Reviews
  - [x] 19.1 Run privacy-reviewer
    - Scope: what a photo, post or Update reveals to strangers, connections and circle members, signed URL lifetime and caching, EXIF and location, notification content, page cache, file deletion, the Expiry_Migration.
    - _Requirements: 20.4_

  - [x] 19.2 Run security-reviewer
    - Scope: upload path, byte type checking, new routes, server actions, text rendering, secret key use.
    - _Requirements: 20.4_

  - [x] 19.3 Run design-reviewer
    - Screenshots at phone and desktop width, light and dark: editor, post page, gallery screen with photos at each audience, Update control, profile page for the Owner, a connection and a Stranger, empty states, View as preview.
    - _Requirements: 20.4, 20.5_

  - [x] 19.4 Fix every Critical and High finding
    - Re-run the affected checks and a reviewer if a fix touches policies or upload code. Never cut the reviews or privacy checks to save time.
    - _Requirements: 20.4_

- [ ] 20. Pull request
  - [-] 20.1 Open the pull request and stop **(Dominic merges)**
    - Confirm `git status` clean, branch pushed. Open PR `Spec 06: Writing, gallery and status` into `main` with the git.md headings (Summary, Spec, Tasks completed, Database changes with advisor results, Tests, Reviews, Notes).
    - Tests section states: the property suite in `tests/property/` was **not run, on Dominic's instruction**, and the expiry guard change is covered by pgTAP only. Include the new Swahili strings, the `sharp` dependency and the browser downscale and 3.5 MB limit for his confirmation, the Terms line recommendation, and any advisor finding beyond the baseline.
    - Do not merge. Ask Dominic to review and merge, then stop.
    - _Requirements: 19.7, 19.8, 20.7, 18.4_

## Notes

- Tasks marked `*` are optional test sub-tasks and can be skipped for a faster MVP. Never skip: the pgTAP file (3.1, 3.3), the Silence_Test (17.1), the hosted storage checks (17.4), EXIF removal (6.1) and the three reviews (19).
- Cut list, first to last, if time runs short (design): 1 paging of `/gallery` beyond 24; 2 the larger photo dialog; 3 Blog tab excerpts (titles and dates only); 4 `removeUnreferenced`; 5 the "More" menu (wrapping pills); 6 the `all=1` See all view; 7 the Update photo, then the place. The plain text Update with its preset expiry is built first.
- Tasks that need Dominic: 3.2 (migration plan approval), 6.1 (confirm `sharp` and client downscale, at PR), 15.2 (Swahili), 17.2 and 17.3 (demo seed approval and run), 20.1 (merge).
- Each property test references its property number in the design; database invariants are proven by pgTAP file 22 only.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["4"] },
    { "id": 6, "tasks": ["5.1"] },
    { "id": 7, "tasks": ["5.2", "5.3", "5.4"] },
    { "id": 8, "tasks": ["5.5", "5.6", "5.7"] },
    { "id": 9, "tasks": ["5.8", "5.9"] },
    { "id": 10, "tasks": ["5.10", "5.11", "5.12", "5.13"] },
    { "id": 11, "tasks": ["5.14"] },
    { "id": 12, "tasks": ["6.1"] },
    { "id": 13, "tasks": ["6.2", "6.3"] },
    { "id": 14, "tasks": ["6.4"] },
    { "id": 15, "tasks": ["7.1"] },
    { "id": 16, "tasks": ["7.2"] },
    { "id": 17, "tasks": ["7.3"] },
    { "id": 18, "tasks": ["7.4"] },
    { "id": 19, "tasks": ["7.5"] },
    { "id": 20, "tasks": ["8"] },
    { "id": 21, "tasks": ["9.1"] },
    { "id": 22, "tasks": ["9.2"] },
    { "id": 23, "tasks": ["9.3", "10.1"] },
    { "id": 24, "tasks": ["11.1"] },
    { "id": 25, "tasks": ["11.2"] },
    { "id": 26, "tasks": ["12.1"] },
    { "id": 27, "tasks": ["13.1"] },
    { "id": 28, "tasks": ["13.2"] },
    { "id": 29, "tasks": ["13.3", "14.1"] },
    { "id": 30, "tasks": ["15.1"] },
    { "id": 31, "tasks": ["15.2"] },
    { "id": 32, "tasks": ["16"] },
    { "id": 33, "tasks": ["17.1"] },
    { "id": 34, "tasks": ["17.2"] },
    { "id": 35, "tasks": ["17.3"] },
    { "id": 36, "tasks": ["17.4", "17.5"] },
    { "id": 37, "tasks": ["17.6"] },
    { "id": 38, "tasks": ["18.1", "18.2"] },
    { "id": 39, "tasks": ["19.1", "19.2", "19.3"] },
    { "id": 40, "tasks": ["19.4"] },
    { "id": 41, "tasks": ["20.1"] }
  ]
}
```
