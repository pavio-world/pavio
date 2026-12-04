# Implementation Plan: Stories (Spec 08)

## Overview

TypeScript on Next.js and Supabase. The order follows the brief: branch, pure logic, composer and post action, delete, queries, viewer, profile ring, home row, seen state, viewer list, View as renderer, translations and the Privacy line, caching and routes, flag on, tests, documents, reviews, pull request.

This spec adds **no database migration**. If a real gap needs one, STOP, write the reason, the SQL and the tests, and ask Dominic first (Requirement 33). Property tests are unit project tests (Vitest and fast-check) beside the pure code, as the design says. Nothing in `tests/property/` is run, because no policy, `can_view` or visibility function changes.

Conventions that apply to every task:

- Each task ends with only the checks for what changed: `npm run typecheck`, the Vitest files it touched, and `npm run lint` when UI changes. The full suites, `build`, Playwright, pgTAP and the advisors run once, in task 18.
- Then one atomic Conventional Commit staged by path (git.md: `git add <paths>`, check `git status` and `git diff --staged`), a short `DEVLOG.md` entry (structure.md rule 5), and a push of `spec/08-stories` after each completed top-level task.
- Every UI task adds its English and Swahili keys together (same keys in `en.ts` and `sw.ts`). Task 14 audits them.
- Story code names no admin client, never reads `circles`, `circle_members` or `item_circles`, logs only error names or codes, and gives every `<Link>` `prefetch={false}`.
- `now` is computed once per request and passed down. Story visibility is always decided through `page_items` for the Acting_Profile, never a direct `content_items` read (except the one owner read in `getMyStoryForEdit`).
- Tasks marked **(Dominic)** have exact numbered steps and then STOP. Never edit `.env` files, run a seed against the hosted project, or print a credential without his approval.
- Optional tasks follow the cut order in Requirement 35 and are marked `*`. If one is cut, record it in `docs/future-features.md` and in the pull request. Never optional: audience checks, expiry filtering, labels, View as, the reviews.

## Tasks

- [x] 1. Branch, baseline and prompt file
  - [x] 1.1 Verify the branch and commit the prompt and spec files
    - Confirm `git branch --show-current` is `spec/08-stories` and that it was created from an up to date `main`. Do not touch `main`.
    - Check whether Spec 07 is merged into `main`. If it is not, note it: the pull request in task 21 cannot be opened until it is (Requirement 34.6). Continue working meanwhile.
    - Run `npm run build` once and save the route table and first load JS to a scratch note for the comparison in task 18.3.
    - Confirm `stories` is not a reserved handle and that `reserved-handles.test.ts` passes with no edit (Requirement 30.1).
    - Stage by path and commit `docs/kiro-prompts/08-stories.md` as `docs(kiro): add spec 08 stories prompt`, and `.kiro/specs/08-stories/` as `docs(stories): add spec 08 requirements, design and tasks`. Push the branch.
    - _Requirements: 30.1, 34.5, 34.6_

- [x] 2. Pure logic (no React, no I/O)
  - [x] 2.1 `isStoryActive` in `src/features/stories/active.ts`
    - `isStoryActive(expiresAt, now)`: true only when both parse and `expiresAt > now`; null, missing, unparsable or equal gives false.
    - `active.test.ts`: `now` one millisecond before, equal to and one millisecond after `expires_at`; null, undefined, `""`, `"garbage"`; an unparsable `now`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6_

  - [x] 2.2 Story schema and backgrounds in `schema.ts` and `background.ts`
    - `BACKGROUND_NAMES` (taken from `design-system.md` tokens), the Zod schema (text 1 to 280 after trim, `z.enum` background, audience through the existing audience shape, circles need at least one id) and `readStoryForm`. `background.ts` maps each name to one class (never an inline style) with a default for an unknown value.
    - `schema.test.ts`: text only, photo only (flag passed by the action), both, neither, empty and whitespace text, 280 and 281 characters (count code points), unknown background, circles with no ids.
    - `background.test.ts`: read the colour pairs from the design system and assert at least 4.5:1 for every name; an unknown value returns the default class.
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.4_

  - [x] 2.3 View model and ordering in `view-model.ts`
    - `MAX_ACTIVE_STORIES = 10` with the `shortcut:` comment from the design, `activeStoriesOf(rows, now)`, `buildRingState({ rows, now, isOwnerOrManaged, seenStoryIds })` (owner or managed is always `seen` and ignores the seen set), `buildHomeStoryRow` (Add_Story_Entry first, own ring next, then unseen group before seen group, newest Active_Story first inside each, no other ranking signal), and `buildStoryViewerList` (active rows oldest first, `prevId` and `nextId`, default start at the first unseen else the oldest).
    - `view-model.test.ts`: expired rows are dropped for the owner too; ring states for owner, seen, unseen and none; ordering with ties; no entry for an owner with no visible Active_Story; the output carries no count of hidden stories; neighbour ids at both ends.
    - _Requirements: 7.5, 8.2, 8.3, 8.5, 8.7, 8.10, 8.14, 9.4, 10.2, 11.1, 17.1, 17.2, 1.10_

  - [x] 2.4 View recording decision in `record-decision.ts`
    - `shouldRecordStoryView({ viewer, ownerId, isPreview, isPrefetch })` as in the design. It returns `{ viewerId }` (the Acting_Profile) or `null`.
    - `record-decision.test.ts`: one case each for signed out, not onboarded, owner, a managed profile that owns the story, Preview, Prefetch_Request and the positive case. The error render, the ring and the row never call it (checked by the Silence_Test in task 17.1).
    - _Requirements: 19.1, 19.2, 20.1, 20.2, 20.3, 20.4, 20.7_

  - [ ]* 2.5 Property test for the expiry boundary
    - **Property 1: Expiry boundary**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.6**

  - [ ]* 2.6 Property test for uniform active filtering
    - **Property 2: Active filtering is uniform everywhere**
    - **Validates: Requirements 7.5, 17.1, 17.2**

  - [ ]* 2.7 Property test for story detail validation
    - **Property 8: Story detail validation matches the fixed rules**
    - **Validates: Requirements 1.3, 1.4, 1.5, 1.6, 2.4**

  - [ ]* 2.8 Property test for the active story cap
    - **Property 9: The active-story cap is a hard boundary at 10**
    - **Validates: Requirements 1.10**

  - [ ]* 2.9 Property test for the view recording decision
    - **Property 5: The view recording decision is exact**
    - **Validates: Requirements 19.1, 19.2, 20.1, 20.2, 20.3, 20.4, 20.7**

- [x] 3. Story files: upload kind, signing and the sweep
  - [x] 3.1 Add the `story` image kind
    - Add `"story"` to `ImageKind` in `src/features/content/image.ts` with `targetEdge("story") = 2048`. Extend the existing `image.test.ts` cases. `UploadForm` and `downscaleImage` already take the union, so no client change.
    - _Requirements: 3.1, 3.2_

  - [x] 3.2 Sign and sweep story paths
    - `pathsToSign` in `media-paths.ts`: allow `content_type` `story`, still only a three part path whose middle part equals the row's kind. `storage.ts`: add `"story"` to the `removeUnreferenced` kind union and bucket branch (sweep keeps files referenced by any row and files under one hour old), add `signRowMedia` with `SIGNED_URL_SECONDS = { default: 300, story: 120 }` (a parameter only, session client, no admin client).
    - Extend `media-paths.test.ts` and `storage.test.ts`: a story path is signed; a path with another middle part, an expired row (filtered before signing by the caller) and a prefetch signs nothing; the sweep keeps a referenced story file and a file under an hour old; story URLs use 120 seconds.
    - _Requirements: 3.6, 3.7, 17.3, 18.1, 18.2, 18.3, 18.4, 18.6, 18.7_

- [x] 4. Composer and post action
  - [x] 4.1 `createStory` in `src/features/stories/actions.ts` (`"use server"`)
    - In the design's order: flag off returns the generic refusal with no read or write; parse with the schema; `getActingContext()`; count the Acting_Profile's own Active_Stories through `getPageRows(acting, acting)` and refuse at 10 before touching a file; sniff, strip EXIF, resize, WebP and size limit through the existing pipeline; upload to `private-media` at `newObjectName(acting, "story")`; one `create_content_item` call with `p_owner` set to the Acting_Profile and no client path, owner or expiry; on a database error remove the file and map the error through `mapDbError` with the existing overrides; on success `removeUnreferenced`, `revalidatePath("/", "layout")` and redirect to `/home`. Log only codes or names.
    - Add `content.error.storyLimit` and the "add a photo or a line of text" message in both languages.
    - `actions.test.ts` with a mocked client: neither text nor photo; text 0 and 281; bad background; circles with no ids; a circle not owned (generic message, no circle named); cap at 9 and 10; bad file type and oversize (nothing stored); cleanup when the database write fails; `p_owner` is the Acting_Profile and no expiry is sent; flag off writes nothing; one `create_content_item` call and no second write for the circle links.
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.9, 1.10, 2.4, 2.5, 2.6, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 28.2_

  - [x] 4.2 Composer page at `/home/story`
    - `src/app/(app)/home/story/page.tsx` (`noindex`, redirects to `/home` while the flag is off): textarea with `maxLength={280}` and a live characters left count, the photo input through the `UploadForm` pattern with `kind="story"`, background swatches from `BACKGROUND_NAMES` rendered with classes, `AudienceFields` defaulting to connections with no group, the all followers circle offered to a business through `listCircleChoices`, and a submit button disabled while pending. Add the composer strings in both languages. Check at 360 px.
    - Run `npm run lint` and the touched tests.
    - _Requirements: 1.1, 1.2, 1.7, 1.9, 2.1, 2.2, 2.3, 28.1, 29.4_

- [x] 5. Delete
  - [x] 5.1 `deleteStory` and `getMyStoryForEdit`
    - `getMyStoryForEdit(id, acting)` in `queries.ts` is the only direct `content_items` read in this feature. `deleteStory({ id })` returns the same `content.error.gone` message for a bad uuid, a missing story and another profile's story; deletes with `owner_profile_id = acting` and `content_type = 'story'`; removes the file best effort (a failure is logged by name only and still reports deleted); then `removeUnreferenced` and `revalidatePath("/", "layout")`; refuses while the flag is off. The `story_views` rows go through the existing cascade.
    - Extend `actions.test.ts`: the three gone cases are identical; the delete filters include the owner and type; a file removal failure still reports deleted; flag off changes nothing.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6_

- [x] 6. Queries
  - [x] 6.1 Viewer data and the seen set
    - In `queries.ts`: `getStoryViewerData(ownerId, viewerId, storyId, now, prefetch)` (reads `getPageRows` once, `activeStoriesOf`, oldest first, resolves `?id=` through `uuidSchema` and membership, otherwise the first unseen else the oldest, returns `{ ok: false }` for a prefetch, an empty list, a bad id or an id not in the list) and `getMySeenStoryIds(actingId, storyIds)` (one `story_views` select for the Acting_Profile, returns an empty set on error after `logDbError`).
    - `queries.test.ts` with a recording fake: the viewer is always passed explicitly; a prefetch reads and signs nothing; every failure case returns the same `{ ok: false }`; the seen read filters by `viewer_profile_id` and the given ids only.
    - _Requirements: 7.5, 7.7, 11.1, 13.1, 13.3, 16.1, 16.4, 16.5, 19.1, 26.2_

  - [x] 6.2 Home row data
    - `getHomeStoryRowData(actingId)`: one `getMyRelationships` call; candidates are accepted connections and outgoing follows, deduped, newest first, capped at 20; `Promise.all` of one `getPageRows(acting, acting)` and up to 20 `getPageRows(candidate, acting)`; one `getCardProfiles` call for names and dot colours; one `story_views` select for the collected Active_Story ids. A failed owner is dropped; a failed relationships or `story_views` read returns `{ ok: false }` (Add_Story_Entry only). Returns nothing and runs no query while the flag is off.
    - Test the exact query count (1 relationships, at most 21 `page_items`, 1 `story_views`, plus the one batched card lookup), the cap of 20, dedupe, the failure cases, and that the viewer is the Acting_Profile in every call.
    - _Requirements: 8.3, 8.4, 8.6, 8.8, 8.9, 8.11, 8.13, 16.1_

- [x] 7. Viewer
  - [x] 7.1 `StoryRing`, `StoryCard` and the story strings
    - `story-ring.tsx`: unseen is a 2 px ring, seen is a 1 px ring (different by more than colour), each with an `aria-label` from `t()`, `none` renders the children unchanged. `story-card.tsx`: pure, reads only `text`, `background` and the signed image URL, label through `storyLabelText`, plain text nodes, plain `<img>` with alt from the owner's name and a translated phrase, no `dangerouslySetInnerHTML`. Add the `story.*` strings in both languages.
    - Tests: ring classes and labels differ; `none` adds no markup; the card for `member_label`, `only_for_you`, `shared_with_you` and none; an unknown background falls back to the default class; the card makes no request.
    - _Requirements: 1.6, 1.7, 10.4, 11.2, 11.7, 12.1, 12.3, 12.4, 12.5, 12.6, 12.7, 14.1, 14.2, 14.3, 18.7, 23.3_

  - [x] 7.2 Viewer route at `/[handle]/stories`
    - `src/app/(public)/[handle]/stories/page.tsx` (`noindex`): flag off, unknown handle, bad id, no active story, expired, deleted and not visible all render the same Not_Available_State with the same status and markup and a link to `/home` or the profile. A prefetch returns an empty shell. Otherwise read once through `getStoryViewerData` as the Acting_Profile (null signed out), sign only the one shown story's photo through `signRowMedia`, show avatar, name, relative time in Nairobi time and the label, and render Next, Previous and Close as `<Link prefetch={false}>` to the neighbouring ids (past the last story, Close). Every control is at least 44 px with a name from `t()`. Move focus into the viewer on open. No view is recorded yet.
    - Tests: every not available case yields identical output; a prefetch signs and reads nothing; the label comes only from the row fields; only the shown story is signed; no `circles`, `circle_members` or `item_circles` is named.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 12.1, 13.1, 13.2, 13.3, 13.4, 13.5, 16.1, 18.2, 18.4, 18.5, 26.1, 26.2, 28.1_

  - [x] 7.3 Keyboard shortcuts and the delete control
    - `story-keys.tsx` (tiny client component): `ArrowLeft`, `ArrowRight` and `Escape` call the same hrefs through the router. The Owner sees a delete control behind the existing `ConfirmDialog` that calls `deleteStory` and returns to the profile. Focus returns to the opener on close. The server action still re-checks ownership.
    - Tests: the delete control renders for the Owner only; keys map to the neighbour hrefs; the page works with no script.
    - _Requirements: 5.5, 11.3, 11.6_

- [x] 8. Profile ring
  - [x] 8.1 Ring on `ProfileHeader`
    - In `src/app/(public)/[handle]/page.tsx` build the ring from the `pageRows.rows` already fetched (no extra `page_items` call). Read `getMySeenStoryIds` only when there is an active story and the viewer is onboarded and not the Owner or a managed Owner; never for a signed out visitor. Owner and managed Owner always see the seen ring. Wrap the avatar in `StoryRing` and link it to `/<handle>/stories` with `prefetch={false}`. Skip all of it while the flag is off. If a profile has no visible Active_Story the header markup is exactly the no story markup. The ring records no view.
    - Tests: public story and signed out shows a ring, a connections story and signed out shows none, an invisible story and a missing story render byte identical headers, an expired owner story shows no ring, the seen read is skipped in the three cases above.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 10.1, 10.2, 10.3, 10.5, 17.1_

  - [ ]* 8.2 Property test for acting as one profile
    - **Property 3: Acting as one profile never shows another managed profile's story**
    - **Validates: Requirements 9.2, 16.1, 16.2, 16.3**

  - [ ]* 8.3 Property test for no hint
    - **Property 4: No hint for a story the viewer may not see**
    - **Validates: Requirements 10.1, 10.2, 10.3**

- [ ] 9. Home story row (cut after the Viewer_List; keep the profile ring)
  - [ ]* 9.1 Row component and `/home` wiring
    - `home-row.tsx` (server component): a horizontal `<ul>` of `<Link prefetch={false}>` at least 44 px; the Add_Story_Entry to `/home/story` first, then the own ring, then others in the order from `buildHomeStoryRow`. With nothing else, only the Add_Story_Entry shows, with no empty slot or message. Wire it above the content in `src/app/(app)/home/page.tsx`; a data failure shows the Add_Story_Entry only; nothing renders and no query runs while the flag is off. Add the strings in both languages.
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.7, 8.10, 8.11, 8.12, 8.13, 8.14, 10.2, 26.1_

  - [ ]* 9.2 Tests for the row
    - Markup test: every link has `prefetch={false}`; ordering unseen then seen; an owner with only hidden stories has no entry; the Acting_Profile switch shows the new profile's row and none of the previous one; flag off renders nothing.
    - _Requirements: 8.5, 8.12, 8.13, 8.14, 16.3_

- [x] 10. Seen state
  - [x] 10.1 `record-view.ts` and wiring into the viewer
    - `recordStoryView(supabase, viewerId, storyId)`: `upsert({ story_id, viewer_profile_id }, { onConflict: "story_id,viewer_profile_id", ignoreDuplicates: true })`, no `viewed_at`, errors logged by code only, a thrown error logged by `error.name`, no retry, never throws. In the viewer page call `shouldRecordStoryView` and, when it returns a viewer, `after(() => recordStoryView(...))` with the client created during render (decision 030). Nothing outside the viewer page imports this file.
    - Check that the View as Silence_Test and the content Silence_Test still pass with no edit.
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 20.5, 20.6, 20.8, 27.1_

  - [x] 10.2 Recorder tests
    - `record-view.test.ts`: success, duplicate ignored, a database error logged by code, a throw logged by name, a `console.error` spy proves no message, handle or name is printed, the call sends only the two columns. One view for each story shown. A source scan test: `record-view` is imported only by the viewer page.
    - _Requirements: 19.1, 19.3, 19.4, 19.5, 20.5, 20.6, 20.8_

- [ ] 11. Viewer list (cut third; keep view recording)
  - [ ]* 11.1 `getStoryViewers` and the list UI
    - `getStoryViewers(storyId)` reads `story_views` for the story and `getCardProfiles` for names and avatars, returns `null` on any failure after a code only log. The viewer page calls it only when the Acting_Profile is the Owner, shows the count and the list, shows a translated neutral name for an unreadable profile, and shows no circle name, id or audience. A viewer later removed from a circle stays in the list. Add the strings in both languages.
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6_

  - [ ]* 11.2 Tests for the list
    - No read for a non Owner; a failed read shows the story without count or list; an unresolved card shows the neutral name; the list holds a removed circle member.
    - _Requirements: 21.2, 21.3, 21.5, 21.6_

  - [ ]* 11.3 Property test for the owner only list
    - **Property 6: The Viewer_List is owner only**
    - **Validates: Requirements 21.1, 21.2**

- [x] 12. View as renderer
  - [x] 12.1 Register `story` in the shared registry
    - Add `story: StoryCard` to `RENDERERS` in `src/features/view-as/registry.ts` through the existing wrapper pattern (three steps of decision 011). Sign story files in the profile page and the Preview through `signRowMedia` for rows the Preview or `page_items` returned only. The renderer opens no viewer and shows no add, delete or Viewer_List control in the Preview.
    - Run `registry.test.ts` and `silence.test.ts` in `features/view-as` with no weakening.
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 24.3, 24.4_

  - [x] 12.2 Preview tests
    - The Preview shows a story row only if `view_as` returned it and it is active; the simulated viewer's label is shown (member label, "Only for you", "Shared with you"); the owner sees nothing the simulated viewer could not; no view is recorded; with the flag off a story row still falls back to the generic card.
    - _Requirements: 24.1, 24.2, 24.5, 24.6, 28.3_

  - [ ]* 12.3 Property test for the preview
    - **Property 7: The preview shows exactly what `view_as` returned, filtered by activity**
    - **Validates: Requirements 24.1, 24.2, 24.6**

- [ ] 13. Optional extras (cut first)
  - [ ]* 13.1 Automatic advance and progress bars
    - Only if time allows. A fixed time per story with progress bars and a pause control that works with touch and keyboard. While `prefers-reduced-motion: reduce` there is no auto advance and no bar animation. Add the strings in both languages.
    - _Requirements: 15.1, 15.2, 15.3_

  - [ ]* 13.2 Change the audience after posting
    - Only if time allows. Owner only control that reads the current audience and circle ids through `item_audience` and calls `set_item_audience` as the Acting_Profile in one call, with one `gone` message for a missing story and another profile's story. Reuse `AudienceFields`. Add tests for the same message in both gone cases and the single call.
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 14. Translations and the Privacy line
  - [x] 14.1 Privacy version bump approval **(Dominic)**
    - Steps for Dominic, then STOP:
      1. Read the planned line: "If you watch someone's story, the owner of that story can see your name in their list of viewers." (English and Swahili are in the task 14.2 diff.)
      2. Decide whether `site.legal.privacyVersion` moves from `2026-12-03` to `2026-12-04`. Requirement 22.2 says yes, and a bump makes every existing user accept once again.
      3. Reply "bump" or "no bump". Record the answer in decision 034 or 037's neighbour note in task 19.1 and in the pull request.
    - Apply no bump until he answers. If the viewer list (task 11) was cut, tell him the line is then not needed and ask whether to skip both.
    - _Requirements: 22.2, 22.4_

  - [x] 14.2 Privacy page line
    - Add `storyViews` to `SECTIONS.privacy` after `visibility` in `src/features/legal/legal-page.tsx`, with `legal.privacy.storyViewsHeading` and `legal.privacy.storyViewsBody` in English and Swahili. Apply the version bump only as Dominic decided in 14.1, and change nothing else in the acceptance flow. Update the existing legal tests.
    - _Requirements: 22.1, 22.2, 22.4_

  - [x] 14.3 Audit parity and list the new Swahili strings
    - Confirm every new `story.*`, `content.error.*`, composer, row and legal key exists in `en.ts` and `sw.ts` and the parity check passes. Write every new Swahili string into `.kiro/specs/08-stories/swahili-strings.md` and the `DEVLOG.md` entry. Check noun class agreement and that no component hard codes product name or text. Check every story screen at 360 px in both languages with no horizontal scroll.
    - _Requirements: 29.1, 29.2, 29.4_

  - [x] 14.4 Swahili review **(Dominic)**
    - Steps for Dominic, then STOP:
      1. Open `.kiro/specs/08-stories/swahili-strings.md`.
      2. Mark each string "ok" or write the correction beside it.
      3. Reply with the list. The developer applies the corrections and re-runs the parity check.
    - The second native speaker check in `docs/LEGAL.md` stays open as a tracker only; list it in the pull request.
    - _Requirements: 29.2, 29.3_

- [x] 15. Caching and routes
  - [x] 15.1 Proxy, network-only and robots
    - `proxy.ts`: add `isStoryViewerPath` (`^/[a-z][a-z0-9_]{2,29}/stories(/.*)?$`) so the sign-in redirect (`/sign-in?next=...`) and `Cache-Control: private, no-store` also apply to `/[handle]/stories`. `/home/story` is already covered by the `/home` entry in `APP_ROUTES`, `network-only.ts` and `robots.ts`; prove it with tests instead of adding entries.
    - `network-only.ts`: add a self contained regex for `/[handle]/stories` (no import from `proxy.ts`, decision 008). `robots.ts`: add `"/*/stories"`.
    - Add one case per file to `proxy.test.ts`, `network-only.test.ts` and `robots.test.ts`, including `/home/story` covered by the existing entry. Confirm `reserved-handles.test.ts` passes unchanged.
    - _Requirements: 25.1, 25.2, 25.3, 25.5, 25.6, 25.7, 30.1_

- [x] 16. Checkpoint - feature complete with the flag still off
  - Ensure `npm run typecheck`, `npm test` and `npm run lint` pass, ask the user if questions arise.

- [x] 17. Flag on
  - [x] 17.1 Silence_Test and the acting-as test that gate the flag
    - `src/features/stories/silence.test.ts` scanning `src/features/stories`, `src/app/(app)/home/story` and `src/app/(public)/[handle]/stories` (non test files), with a "rules fire on bad input" block (a self test per rule) and a "real files are clean" block. Fail on: `circles`, `circle_members` or `item_circles` read; the admin client or `SUPABASE_SECRET`; `console.*` printing `.message`; a `<Link` without `prefetch={false}`; `dangerouslySetInnerHTML`; `story_views` outside `record-view.ts`, the seen read and `getStoryViewers`; `createSignedUrl` or `createSignedUrls` outside `storage.ts`; the `notifications` table or `record_profile_view`; `record-view` imported anywhere but the viewer page.
    - A test with two managed profiles under one fake login and a story only profile B may see: acting as A shows no ring, no row entry and no viewer result for it.
    - _Requirements: 16.2, 20.8, 27.2, 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.7, 32.3, 32.4_

  - [x] 17.2 Turn `flags.stories` on
    - Only after 17.1 and all story tests pass (Requirement 28.4): set `stories: true` in `src/config/flags.ts` and update `flags.test.ts` in the same commit. Commit as `feat(stories): turn on the stories flag`.
    - _Requirements: 28.3, 28.4_

  - [x] 17.3 Seed and eyeball with active stories **(Dominic)**
    - Steps for Dominic, then STOP. The developer does not run the seed against the hosted project and never prints a credential:
      1. Approve running `npm run seed` against the `pavio` project (never `pavio-prod`) so the seeded stories are active: Amina's family story, Kahawa Corner's follower story and Zawadi's expired story.
      2. After approval, the developer runs `npm run seed` then `npm run seed:verify`. If he prefers, he runs both himself.
      3. Sign in as Amina and open `/home`. You see the Add_Story_Entry and your own ring in the seen style.
      4. Sign in as Wanjiru (a member of Amina's family circle). Amina's ring is unseen. Open `/amina/stories`. You see the label "Fam" and the story.
      5. Sign in as a connection of Amina who is not in the family circle (Brian). There is no ring on `/home` or on `/amina`, and `/amina/stories` shows the not available state.
      6. Signed out, open `/amina`: no ring. Open `/amina/stories`: redirect to sign in.
      7. Sign in as Amina again and open `/amina/stories`: Wanjiru is in the viewer list, Brian is not.
      8. As Amina open View as Wanjiru and View as Brian: the story and label match steps 4 and 5, and the viewer list does not change.
      9. Switch to Kahawa Corner and look at its story as a follower: the label is "Shared with you". Zawadi's expired story shows nowhere.
      10. Reply "ok", or list what is wrong. If something leaks, the developer sets the flag back to `false` and fixes it first.
    - _Requirements: 28.4, 36.1, 36.2, 36.3_

- [x] 18. Tests and verification (once, at the end)
  - [x] 18.1 Playwright (360 px and 1440 px)
    - Signed out `/[handle]/stories` and `/home/story` redirect to sign in with `Cache-Control: private, no-store`; the service worker caches neither; `/robots.txt` contains `Disallow: /*/stories`; the ring on a public profile with a public Active_Story shows signed out; a profile with a non public story renders the same as one with none. The signed in flow runs only if a seeded demo login that exposes no secret exists through environment variables never printed or committed; otherwise record the skip and the reason.
    - _Requirements: 25.1, 25.3, 25.6, 32.7, 32.8, 32.9_

  - [x] 18.2 pgTAP files
    - Run `07_content_can_view`, `10_story_labels`, `11_view_as`, `15_storage` and `20_circle_silence` with `supabase test db --linked` in groups (pooler circuit breaker note in `AGENTS.md`) and report the results. No new pgTAP file, because there is no migration. If a change turns out to touch a policy, `can_view` or a function, STOP and ask Dominic.
    - _Requirements: 32.5, 32.6_

  - [x] 18.3 Full verification run
    - `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (compare with the task 1.1 baseline), and the Supabase advisors. Anything beyond the Baseline_Advisors in `docs/SECURITY.md` is a finding. Do NOT run `tests/property/`.
    - _Requirements: 32.10, 32.11, 32.12_

- [x] 19. Documents
  - [x] 19.1 Decision files 034 onward
    - Highest existing is 033. 034 one story per viewer request by id; 035 the home row without a migration, capped at 20; 036 shorter signed URL lifetime for story files; 037 the 10 story cap as an app rule with a stated race; 038 the `story` renderer in the shared registry. Add the Privacy version decision from task 14.1 as 039 if needed.
    - _Requirements: 34.3_

  - [x] 19.2 Update project documents
    - `PROGRESS.md` (and correct its stale "Next" section), `DEVLOG.md`, `docs/ARCHITECTURE.md` (routes, home row, ring, view recording), `docs/SECURITY.md` (story routes, the acting profile rule, the signed URL window of about 3 minutes against 6 for gallery and status, view recording), `docs/LEGAL.md` in one edit (viewer visibility, retention of expired stories and their files, still no report or block), `docs/future-features.md` (video, replies, auto advance, archive, deleting expired files, plus anything cut), `AGENTS.md` only if a command changed. `docs/DATABASE.md` is not touched because there is no migration. Check the `docs/LEGAL.md` edit omits none of its three items.
    - _Requirements: 22.3, 34.1, 34.2, 35.3_

- [x] 20. Reviews
  - [x] 20.1 Run privacy-reviewer
    - Scope: who can see a story and its file, labels, the acting profile rule, the viewer list, View as, caching.
    - _Requirements: 34.4_

  - [x] 20.2 Run security-reviewer
    - Scope: upload, the two Server_Actions, ids from the client, signed URLs, logging.
    - _Requirements: 34.4_

  - [x] 20.3 Run design-reviewer
    - Screenshots of the row, rings, viewer, composer and viewer list, light and dark, phone and desktop. Use the stories from task 17.3; state which states could not be shown.
    - _Requirements: 34.4_

  - [x] 20.4 Fix every Critical and High finding
    - Re-run the affected checks, and the reviewer again if a fix touches an action, the recorder, signing or a route. Never cut the reviews to save time.
    - _Requirements: 34.4, 35.2_

- [x] 21. Pull request
  - [x] 21.1 Open the pull request and stop **(Dominic merges)**
    - Confirm Spec 07 is merged into `main`. If not, STOP and tell Dominic. Confirm `git status` is clean and the branch is pushed. Open `Spec 08: Stories` into `main` with the headings Summary, Spec, Tasks completed, Database changes (none, with advisor results), Tests, Reviews, Notes.
    - Include the new Swahili strings, the Privacy version decision, what was cut, the seed and eyeball result from 17.3, and a statement that no property suite was run because there is no migration.
    - Do not merge. Ask Dominic to review and merge, then stop.
    - _Requirements: 34.5, 34.6_

## Notes

- Tasks marked `*` are optional. Cut order: 13.1 automatic advance, 13.2 change the audience, task 11 Viewer_List (view recording in task 10 stays), task 9 Home_Story_Row (the profile ring in task 8 stays). The property tests (2.5 to 2.9, 8.2, 8.3, 11.3, 12.3) are also optional.
- Never cut: audience checks, expiry filtering, labels, View as, view recording, the Silence_Test and the three reviews.
- Tasks that need Dominic: 14.1 (version bump), 14.4 (Swahili), 17.3 (seed and eyeball), 21.1 (merge). Any migration would need his written approval first.
- Property tests are Vitest and fast-check with at least 100 runs, tagged `// Feature: 08-stories, Property N: <text>`, placed beside the pure code. They are not in `tests/property/`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.4", "3.1"] },
    { "id": 2, "tasks": ["2.3", "3.2"] },
    { "id": 3, "tasks": ["2.5", "2.6", "2.7", "2.8", "2.9", "4.1"] },
    { "id": 4, "tasks": ["4.2", "5.1"] },
    { "id": 5, "tasks": ["6.1"] },
    { "id": 6, "tasks": ["6.2", "7.1"] },
    { "id": 7, "tasks": ["7.2"] },
    { "id": 8, "tasks": ["7.3", "8.1"] },
    { "id": 9, "tasks": ["8.2", "8.3", "9.1", "10.1"] },
    { "id": 10, "tasks": ["9.2", "10.2", "11.1", "12.1"] },
    { "id": 11, "tasks": ["11.2", "11.3", "12.2", "13.1"] },
    { "id": 12, "tasks": ["12.3", "13.2"] },
    { "id": 13, "tasks": ["14.1", "15.1"] },
    { "id": 14, "tasks": ["14.2"] },
    { "id": 15, "tasks": ["14.3"] },
    { "id": 16, "tasks": ["14.4"] },
    { "id": 17, "tasks": ["16"] },
    { "id": 18, "tasks": ["17.1"] },
    { "id": 19, "tasks": ["17.2"] },
    { "id": 20, "tasks": ["17.3"] },
    { "id": 21, "tasks": ["18.1", "18.2"] },
    { "id": 22, "tasks": ["18.3"] },
    { "id": 23, "tasks": ["19.1", "19.2"] },
    { "id": 24, "tasks": ["20.1", "20.2", "20.3"] },
    { "id": 25, "tasks": ["20.4"] },
    { "id": 26, "tasks": ["21.1"] }
  ]
}
```
