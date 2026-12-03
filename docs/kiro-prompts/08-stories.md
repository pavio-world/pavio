# Prompt for Kiro: Spec 08, Stories

---

Create a feature spec named `08-stories` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`. Then read spec 00 Requirements 11 (content items), 12 (story views) and 13 (story labels); these migrations: `create_content_vouches_and_can_view` (with `can_view`), `create_content_functions`, `create_story_views`, `create_story_label`, `create_page_items_and_view_as`, `create_storage_buckets` and `status_photo_place_expiry`; the pgTAP files `10_story_labels`, `11_view_as` and `15_storage`; and the spec 02 to 07 requirements and design. `product.md` and `privacy.md` are the source of truth. A leak of a circle only story is the worst possible bug.

## Before you start

 Create the branch `spec/08-stories` from `main`.

## What this spec is

A story is a short lived item (24 hours) with a chosen audience and, for circle stories, a label the viewer sees. It is separate from the Update. The database is finished (spec 00): the `story` content type, the fixed 24 hour expiry, `create_content_item`, `set_item_audience`, `can_view`, `story_label`, `story_views`, the `story` file kind in `private-media`, and `page_items`, which already returns `expires_at`, `story_label_kind` and `story_label_text`. What is missing is posting, viewing, the seen state and the screens. `flags.stories` is still `false` and story rows fall back to the generic card.

It builds no video or audio, no replies or reactions, no story notifications, no stickers or drawing, no highlights or archive, no group audience, no new home page beyond a story row, no bottom navigation, no AI themes, chat or Last.fm.

Done means: Amina posts a photo story to her family circle, which has its member label on. Wanjiru sees a ring for Amina, opens the story, and sees the label "Fam". Brian, a connection outside that circle, sees no ring, no story, no count and no file. A signed out visitor sees nothing. Amina sees that Wanjiru viewed it. View as shows Amina exactly what Wanjiru and Brian would see, and records no view. A business story to all followers shows "Shared with you". After 24 hours it is gone for everyone. Everything reads in English and Swahili on a 360 px phone. The type check, tests and the privacy, security and design reviews pass.

## Scope

**1. Posting a story**

* Post as the **acting profile**, person or business, through `create_content_item` so the item and its circle links are written in one request. Never two requests.
* Details are what the database accepts: `image_path`, `text` of 1 to 280 characters, or both, and an optional `background`. A story needs a photo or text.
* `background` is any string in the database. The app allows only a fixed set of names taken from the design system, validates on the server, renders them with classes (the CSP blocks inline styles) and falls back to a default for an unknown value. Text must meet contrast on each.
* The audience is public, connections (default) or chosen circles, with `AudienceFields`. No group. A business can choose all followers.
* Photos go through the existing upload pipeline: type checked from the bytes, EXIF and location removed, resized, WebP, size limit, `private-media` under `<profile>/story/`. Add the `story` image kind. Remove the file if the database write fails.
* Never accept a path, an owner id or an expiry from the client. The database sets `expires_at`.
* The owner can delete a story, which also removes its file. Changing the audience later is the first thing to cut.
* Check the orphan file sweep covers story files and does not remove a file a row still points to.

**2. Where stories appear**

* A story row on `/home`: the acting profile's own entry first (with "add story"), then accepted connections and followed businesses that have at least one active story **this profile** may see. Unseen before seen.
* A ring on the avatar on `/[handle]` when the viewer may see an active story. Signed out visitors get it for public stories only.
* A ring differs by more than colour between unseen and seen, and has an accessible label.
* No ring, placeholder, count or empty slot ever hints at a story the viewer may not see.
* This is a row of rings, not a feed. Nothing is ranked by popularity.

**3. The viewer**

* Shows one owner's active stories, oldest first: author, time posted, label, photo or text. Next, previous and close work with touch, keyboard and a screen reader. The glass effect is allowed here (design-system).
* No auto advance in the first version. A timer and progress bars are an optional last task, and must respect reduced motion.
* The label comes only from `story_label_kind` and `story_label_text` in `page_items` rows, through the existing `storyLabelText`. The app never works out a label itself and never reads `circles`, `circle_members` or `item_circles` to show one.
* A story that expires or is removed from the viewer while open shows a neutral "not available" state, the same as one that never existed.
* All story text is plain text. No `dangerouslySetInnerHTML`.

**4. Acting profile, expiry and files (the traps)**

* The RLS select policy on `content_items` allows a row when **any** profile the login manages may see it. A plain table query would show a person acting as themselves the stories meant for their business. Decide visibility as the acting profile, with `can_view` or `page_items` for that profile.
* The storage policy follows the same rows. Create signed URLs only for paths from rows already decided for the acting profile.
* `page_items` returns the owner's **expired** stories to the owner. Filter them out of the rings, the viewer, the profile page and View as. Use one pure function for "active", tested at the boundary.
* `pathsToSign` covers only gallery and status today. Add story.
* A signed URL outlives a removal from a circle or an expiry for a few minutes. Say how long, shorten it for stories if cheap, and record it in `docs/SECURITY.md`.
* The story row on `/home` needs stories from several owners and there is no function for that. Compare in the design: (a) no migration, with a stated cap on how many owners are checked and a stated query count, and (b) one new database function that reuses `can_view` and `story_label`. Recommend one and ask me before adding any migration.

**5. Seen state and the viewer list**

* Record a view only when a story is actually shown, as the acting profile, by inserting `story_id` and `viewer_profile_id` into `story_views` and ignoring duplicates.
* Record nothing for the owner, any profile the login manages that owns the story, signed out visitors, View as, prefetches, error renders or the ring itself. A failure never breaks the viewer. Log only an error name or code.
* The owner sees who viewed each active story (names and avatars, through `getCardProfiles`) and the count. Nobody else sees a count or a list.
* A viewer later removed from the circle stays in the owner's list. Do not tell the viewer anything.
* Viewers are named to the owner, so add one plain line to the Privacy page in English and Swahili, bump the privacy version and update `docs/LEGAL.md`.

**6. View as and the shared page**

* Register a `story` renderer in the shared `SectionList` registry, so the profile page and View as show the same thing, with the simulated viewer's label. Keep the existing View as silence tests passing.
* The preview is read only: no view recorded, no add or delete control, and a file is signed only for rows `view_as` returned.

**7. Routes, caching, silence, English and Swahili**

* `stories` is **not** a reserved handle yet. If you add a `/stories` route, check no profile already uses the handle, add the reserved word in a migration (tell me first), and update `01_schema.test.sql`.
* Every route that shows story data sends `Cache-Control: private, no-store`, is in `network-only.ts` where it is an app route, has the signed out rule you state in the design, is `noindex` and is in the robots disallow list. The service worker caches no story page, story file or signed URL.
* No `<Link>` that opens a story prefetches.
* Posting, deleting, viewing and circle changes create no notification.
* Every string in English and Swahili with identical keys. List the new Swahili strings in the pull request for my review.
* Turn `flags.stories` on only when posting, viewing and the privacy tests pass. With the flag off, no story UI shows and the actions refuse.

## Things only I can do

Write exact, numbered steps for each, then stop and ask me. Never invent a credential and never print one.

* To review by eye I need active stories. The seed has Amina's family story, Kahawa Corner's follower story and an expired one from Zawadi, and a seed run refreshes their times. Do not run the seed against the hosted project without my approval.
* Any migration needs my approval before it is applied.

## Tests

* Vitest: the "active" function at the expiry boundary, details validation and the background list, row to view model, label text for all three kinds and none, ring and ordering logic, the post and delete actions (bad ids, wrong owner, no circles chosen, bad file, cleanup on failure), and every case in area 5 where a view must or must not be recorded.
* A test that acting as profile A never shows a story only profile B of the same login may see.
* A silence test in the style of specs 02 to 07: no circle read in story viewing code, no admin client, no `error.message` in logs, no `<Link>` without `prefetch={false}`.
* pgTAP: run `07_content_can_view`, `10_story_labels`, `11_view_as`, `15_storage` and `20_circle_silence`. Add tests for any migration, including that a new function returns nothing the viewer may not see and no circle name or id.
* Property tests: only if a migration touches a policy, `can_view` or a function that decides visibility. Then run the story label, visibility, circle privacy and View as files once.
* Playwright: signed out checks on the story routes (redirect or public only, `no-store`, not in the service worker cache). A signed in flow only with a login that exposes no secret, otherwise record the skip and why.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite and the advisors. Anything new against the baseline in `docs/SECURITY.md` is a finding unless the design planned it.

## Documents to update at the end

`PROGRESS.md` (also correct the stale "Next" section), `DEVLOG.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` (story routes, acting profile rule, signed URL window, view recording), `docs/DATABASE.md` only if there is a migration, `docs/LEGAL.md` (viewer visibility, retention of expired stories and their files, still no report or block), `docs/future-features.md` (video, replies, auto advance, archive, deleting expired files), `AGENTS.md` only if a command changed, and `docs/decisions/034-...md` onward for meaningful choices.

## Reviews and pull request

Run `privacy-reviewer` (who can see a story and its file, labels, acting profile, view list, View as, caching), `security-reviewer` (upload, actions, ids from the client, signed URLs) and `design-reviewer` (screenshots of the row, rings, viewer, composer and viewer list, light and dark, phone and desktop). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path (include this prompt file), push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the areas above, with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Give your recommended answer with each question. Raise at least: where the story row and ring sit; the viewer's route; the home row with or without a migration; photo only, text only or both in the composer; how many active stories one profile may have; whether the owner keeps any view of expired stories; whether the viewer list shows in the first version; and whether auto advance is wanted.
* Design: routes and queries, how visibility is decided for the acting profile, the view models, signing, view recording, caching and silence checks. Include correctness properties only for real invariants (for example: a story is shown only if `can_view` allows the acting profile and it has not expired; a preview or prefetch never records a view).
* Tasks: small, ordered, each ending with passing checks. Order: branch, pure logic, composer and post action, delete, queries, viewer, profile ring, home row, seen state, viewer list, View as renderer, translations and the Privacy line, caching and routes, flag on, tests, documents, reviews, pull request. Mark the tasks that need me.
* The deadline is 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi), and AI themes and the demo accounts are still to come. Keep this spec small. Cut in this order: auto advance and progress bars, changing the audience after posting, the viewer list (keep recording views), the home row (keep the profile ring). Never cut the audience checks, expiry filtering, labels, View as or the reviews.
* Do not run property tests or the full suites after every task. Run the checks for what changed, and everything once at the end.
* Follow the build diary and commit rules in structure.md and git.md.
