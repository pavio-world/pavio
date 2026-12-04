# Privacy review: Spec 08 stories

Branch `spec/08-stories`, diff against `main`. Read only review. Ran the unit tests for stories, view-as, proxy, pwa, robots, content and profiles (45 files, 527 tests, all pass). Did not run `supabase test db` or the property suite: no migration, policy, `can_view` or relationship rule changed.

**Verdict: PASS. No Critical, High or Medium findings. Three Low findings.**

## Confirmed

1. **No migration.** `git diff main...HEAD --name-only` lists nothing under `supabase/`. The feature uses `story_views` (migration 20261126021957), `page_items`, `private.story_label` and the private-media policies that already exist.
2. **Who can see a story.** Every viewer path reads through `page_items` (`src/features/profiles/page-rows.ts:17`), which filters by `private.can_view` (`20261126032421_create_page_items_and_view_as.sql`, content branch). The viewer page `src/app/(public)/[handle]/stories/page.tsx:39` calls `getStoryViewerData`, which uses only `getPageRows` (`queries.ts:58`). No visibility logic is reimplemented in TypeScript. `activeStoriesOf` (`view-model.ts:24`) only hides the owner's own expired rows, which `can_view` allows.
3. **One direct `content_items` read.** `getMyStoryForEdit` (`queries.ts:15-23`) filters by `owner_profile_id = acting` and type `story`, and is used only for delete. It cannot expose another profile's story.
4. **Labels.** `StoryCard` takes the label from `row.story_label_kind` and `story_label_text` (`story-card.tsx:12`, `view-as/story-label.ts`), which `page_items` fills from `private.story_label`. The app never reads circles or circle names for a viewer. The private name is not reachable from `src/features/stories` except `listCircleChoices` in the owner's own composer (`home/story/page.tsx:17`). `private.story_label` returns nothing for the owner and nothing when `can_view` is false.
5. **Acting profile.** `createStory` sends `p_owner = ctx.acting.profileId` to `create_content_item` and sends no expiry (`actions.ts:71-81`). `deleteStory` filters by acting profile and type (`actions.ts:113-119`) and returns one message for a bad id, a missing story and someone else's story. The file path is built from the acting profile (`actions.ts:65`). The storage insert policy requires `acts_as` on the first path folder.
6. **View recording.** `shouldRecordStoryView` (`record-decision.ts:7-9`) skips preview, prefetch, signed out and any owner or managed profile. The row is written as the acting profile (`page.tsx:44-52`). The database re-checks `acts_as(viewer)` and `can_view(story, viewer)` on insert (`story_views` migration lines 59-61), so a forged id records nothing. `viewed_at` is never sent, so the first view is kept. Failures are logged by code only (`record-view.ts`). Recording runs after the response.
7. **Prefetch.** The page returns an empty `<main />` for a prefetch before any read (`page.tsx:29`). Links use `prefetch={false}`.
8. **No oracle.** A missing handle, a bad id, an id of another owner's story, an expired story, a story the viewer may not see, and the flag being off all render the same `NotAvailable` markup with status 200 (`page.tsx:21`, `viewer.tsx:15`). The only extra signal is the profile ring, which is built from rows the viewer already may see.
9. **Signed URLs.** Only the shown story is signed (`page.tsx:42`), through the viewer's own client, so storage RLS applies (`storage_private_media_authenticated_select` goes through `content_items` RLS and so `can_view`). Story links last 120 seconds against 300 for other media (`storage.ts:13`). `pathsToSign` now requires the middle path part to equal the row's kind (`media-paths.ts:11-12`), so a story row cannot point at a gallery file. The sign call fails to `null` for an unreadable path.
10. **View as.** Stories render through the shared registry (`view-as/registry.ts:33-41`) from rows the `view_as_items` function already filtered for the simulated viewer. The renderer shows no viewer link, delete control or view list. `view-as/page.tsx:76` only adds story authors to the card lookup. The ring is not passed in preview (`view-as/page.tsx:104`).
11. **Caching.** `proxy.ts:37-39,82-101` sends signed out requests for `/<handle>/stories` to sign-in and sets `Cache-Control: private, no-store` on them. The service worker treats the path as network only (`network-only.ts:9`). `robots.ts` disallows `/*/stories` and the page sets `noindex, nofollow` (`page.tsx:19`). The proxy and network-only regex match the handle pattern (`HANDLE_REGEX`, `onboarding/schema.ts:9`).
12. **Notifications.** The feature adds none, so there is no preview to leak.

## Findings

### Low 1: Home story row is dead code
`getHomeStoryRowData` (`src/features/stories/queries.ts:86-141`) and `buildHomeStoryRow` have no caller outside tests. Task 9 is unchecked (cut). The code is privacy safe (it reads through `getPageRows` per connection and caps at 20), but unused code that runs 22 reads per call is a risk if wired in later without review. Fix: delete it, or keep it and wire it with a review. Rule: privacy.md section 2 (every list goes through the one check; it does).

### Low 2: Signed URL outlives a delete or an expiry for up to 120 seconds
A URL issued before `deleteStory` or before `expires_at` keeps working until its own expiry, and the browser may keep the image in its cache. `actions.ts:126` removes the file, which ends access to the object at once, so this applies mainly to expiry. The 120 second lifetime is the stated limit (decision 036). No change needed; stated here as a known limit.

### Low 3: Ring for a signed out visitor leads to sign-in
`resolveProfileRing` gives a ring to a signed out visitor when a public story exists (`profile-ring.ts:17-26`), and the link goes to a page that redirects to sign-in. This is not a leak: the ring reflects only a public story. It does tell a stranger that a public story is active, which is the same as the page showing it inline. Confirm that this is wanted.

## Rules with no test seen in this diff
- No new pgTAP or property test, because no database object changed. The existing `story_views` and `story_label` policies keep the tests from Spec 00.
- Component level tests exist for the silence rule (`src/features/stories/silence.test.ts`), the record decision, and the proxy, robots and network-only paths. Not run: the Playwright test `tests/e2e/stories.spec.ts` (needs a running app and demo accounts).
- No test shows a story shared to a circle that omits the viewer returning `NotAvailable` against the live database. That case rests on `can_view` tests from Spec 00.
