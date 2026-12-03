# Prompt for Kiro: Spec 06, Writing, gallery and status

---

Create a feature spec named `06-writing-gallery-status` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`, especially decision 002 (`can_view`), 011 and 013 (the section registry and the read only preview), 017 and 019 (profile caching and the shared `SectionList`) and 020 (one call per write). Then read the spec 00 requirements and design for content items (Requirement 11, decisions NQ-5 and D-1), the storage buckets (Requirement 23), `create_content_item`, `set_item_audience`, `item_audience`, `page_items`, `private.content_details_valid`, the one status trigger and the storage policies in their migrations, and the spec 01 to 05 requirements and design, because this spec builds on all of them. `product.md` and `privacy.md` are the source of truth.

## Before you start

1. Spec 05 must be merged into `main`. Check with git. If it is not merged, stop and tell me.
2. Create the branch `spec/06-writing-gallery-status` from `main`.

## What this spec is

Three kinds of page content that already exist in the database and have no screens yet:

* **Writing:** blog posts. Always public, with no audience choice and no label. Title, body and an optional cover image.
* **Gallery:** photos. Each photo has an audience chosen by the owner (public, connections or chosen circles) and shows no label to viewers. Files live in the private bucket and are read through signed URLs.
* **Update (the status line):** a short line such as "Attending the Africa Rising Summit", "I am hiring" or "Vacationing in Diani". The owner can add an optional photo and an optional place, and can choose when it expires, up to a maximum of 2 weeks, or let it stay until changed. One current update per profile. In the interface it is called an **Update**; in the database it stays `status` (a `content_items` row with `content_type = status`). It is not a story: stories are a separate 24 hour feature in spec 08.

The database side is mostly finished (spec 00): `content_items`, the details validation, the one status per owner rule, the audience and circle link functions, `page_items`, `can_view` and the two storage buckets with their policies. One gap exists: today a status can only hold `text` and an optional `emoji`, cannot have a photo or a place, and cannot expire (a check constraint says only a story has `expires_at`, and the trigger sets it only for stories). This spec closes that gap with one migration (area 3), builds the screens and the server code, and registers the next three renderers in the Section_Registry. It adds no new visibility logic in TypeScript: `can_view` already hides any item whose `expires_at` has passed.

It builds no stories, notifications screen, AI features, groups, chat or Last.fm, and no search over posts.

Done means: as Amina I write a post with a cover image and publish it. I upload three photos, make one public, one connections only and one for my circle "the cabal". I set an Update "Attending the Africa Rising Summit" with a photo and a place, that expires in 1 day, and it disappears for everyone but me when the time passes. I replace it with a new one and later clear it. Brian opens my page and sees my Update, my post and exactly the photos he is allowed to see, and not one more. A stranger sees the post, the public photo and the Update only if it is public. Signed out visitors see the same as a stranger. The View as preview shows the same sections for the same viewer. Nobody can tell which circles a photo was shared to. The type check, tests and the privacy, security and design reviews pass.

## Scope

**1. Writing**

* A writing editor at its own route in `(app)`, acting as the current profile: title (1 to 200 characters), body (plain text with newlines kept, 1 to 50,000 characters, rendered as text, never as HTML) and an optional cover image.
* A post page that anyone, signed in or out, can open (public). Decide its route in the design and keep it out of the handle space; every new top level route needs a reserved handle migration. Posts are `writing` items with audience public, so the database already refuses any other audience.
* The owner can edit and delete their own posts. A list of the owner's posts is shown on the page as the Writing section, newest first, with title, a short excerpt, date and the cover thumbnail.
* Cover images go to `public-media` under `<profile id>/writing/<file>` (spec 00 NQ-5). Use the existing storage policies. Read them before writing code.
* Draft, slug and tag support is written up in `docs/future-features.md`. Raise it in the questions below. Do not add a migration for any of them until I decide.

**2. Gallery**

* A gallery screen in `(app)`: upload photos, give each an optional caption (up to 500 characters) and an audience (default connections; public, connections or chosen circles). When circles is chosen, the owner picks from their own circles through the existing circle helpers; nobody else is told which.
* The owner can edit the caption, change the audience with `set_item_audience`, and delete a photo (the database row and the file in storage).
* Files go to `private-media` under `<profile id>/gallery/<file>`, JPEG, PNG or WebP, up to 10 MB (bucket limit). Validate the type by its bytes on the server, not by the file name or the browser's claim. **Remove EXIF and location data from every upload** before it is stored, and resize large images (for example to a long edge of 2048 px) so mobile data users are not sent huge files. Say how in the design and record the library you choose, with a bundle size check.
* Display uses signed URLs made on the server with the viewer's own session, never the secret key. Keep the lifetime short and make sure signed URLs are never cached by the service worker or any shared cache. Use Next Image or equivalent with sensible sizes and lazy loading. Show a clear placeholder when a signed URL fails.
* The profile page shows the Gallery section with exactly the photos `page_items` returns for the viewer, in newest first order. If the viewer can see none, the section is absent: no empty frame, no "hidden" placeholder and no count. Only the owner viewing their own page sees a gentle prompt ("Add your first photo").
* Opening a photo larger (a native dialog with caption, keyboard and screen reader friendly) is in scope. Swiping through photos is not.

**3. Update (the status line)**

* Set, replace and clear an Update: text of 1 to 100 characters, plus an optional single emoji, an optional place (a short text of up to 80 characters; free text, no map and no coordinates), an optional photo, and an expiry. A new Update replaces the old one in one call (read how the database trigger does this before writing code; do not delete then insert in two requests). Clearing deletes the item.
* **Expiry:** the owner chooses from presets: 24 hours, 3 days, 1 week, 2 weeks, or no expiry. The maximum is 2 weeks. The expiry is stored in `expires_at` and counted from the moment the Update is created or replaced. The owner can see how long is left ("Expires in 23h") but never edit `expires_at` directly. The API must never be able to write or extend `expires_at`, as it cannot for stories today. After it passes, the Update is hidden from everyone except the owner by the existing `can_view` rule, and the owner can set a new one in one step. Decide in the design whether the owner sees an expired Update with an "Expired" mark or not at all, and say which.
* **Photo:** one optional photo per Update. It follows the same upload path, type checks, EXIF removal, resize and signed URL rules as the gallery (area 2), and lives in `private-media` under `<profile id>/status/<file>`, so the Update's audience decides who can read it. Replacing or clearing the Update, or its expiry passing, must not leave a file behind that anyone can still read: say in the design how the file is removed when the row is replaced, cleared or expired (an expired file can be cleaned by a scheduled job, a later visit or the next Update, but it must be unreadable by signed URL as soon as the Update expires, which the existing storage policy already does through `can_view`; confirm it with a test).
* **The migration this needs** (the one allowed exception to the rule in area 7). Tell me the plan before you apply it, then add a pgTAP file for it:
  * Allow `expires_at` on `status` items (change the check constraint `content_items_story_expiry`, and keep the rule that a story always has one). Stories stay exactly 24 hours.
  * Let the guard trigger set a status expiry from a chosen duration. Decide how the app passes the duration without being able to write `expires_at` (for example a validated `details.expires_in` preset or a new parameter on a function), and keep a status with no duration as a status with no expiry. Cap it at 14 days in the database, not only in the app.
  * Extend `private.content_details_valid` for `status` with an optional `image_path` (kind `status`, owner folder, as the other kinds are checked), an optional `place` (string, 1 to 80 characters) and the duration field. Keep `image_path` refused on `writing`.
  * Add the `status` kind to `private.media_kind_allowed` for `private-media`, and check the storage select policies still work for a status photo through `can_view`.
  * This reverses spec 00 Requirement 11.14 ("no automatic expiry") for `status`. Record it in a decision file and in the migration comment.
  * Do not run the property tests (see Tests). Cover the expired Update in the pgTAP file instead: an expired Update is visible to nobody but its owner, and `view_as` never shows one.
* The audience of an Update is chosen like the gallery (default connections). Explain in one short line that an Update shown to fewer people is simply not shown to the others.
* Where it is set: decide in the design (the home screen, the page header, or a small control on `/edit`). It must work on a 360 px phone with touch targets of at least 44 px.
* The Update shows in the profile header area on the page, through `page_items` like everything else, not through a new query. The header component is shared with the View as preview, so the preview shows the same Update for the same viewer. A photo, a place and the time left show only when they exist.
* The plain text Update must work first. If time runs short, the photo can be cut before the expiry and the place can be cut before the photo (say this in the design's cut list).

**4. The profile page, its four tabs and the preview**

* The profile page `/[handle]` gets four tabs under the header, in this order: **About**, **Gallery**, **Vouches**, **Blog**. My mockup (`docs/kiro-prompts/assets/06-profile-tabs.png`, look at it before the design) shows the header (cover, photo, name, role line, place, buttons, counts), then a status card, then the tab bar, then the active tab's content. **This spec is about function, not looks.** The layout is still rough on purpose and a separate polish pass will match the mockup once everything works. Build clean, plain, correct screens with the design system tokens, readable on a 360 px phone and accessible, and do not spend tasks on the glass effect, the cover banner, avatar stacks, animations or pixel matching. Structure matters (four tabs, the status line above them, the sections in the right tab); styling can change later without touching logic.
* What goes in each tab:
  * **About:** the profile's bio and "what I do" tags (already built in spec 02). Nothing new in the database.
  * **Gallery:** the Gallery section from area 2, as a grid of thumbnails with the count and a See all link when there are more than fit.
  * **Vouches:** the Top 8 and Endorsements sections that spec 05 already built, moved here. Their renderers and `SectionList` entries stay as they are; only where they appear changes.
  * **Blog:** the Writing section from area 1. The label in the interface is "Blog". The database value stays `writing`.
* Tabs are native links that set a `?tab=` value on the same page, rendered on the server with no client JavaScript needed, like the tabs on `/vouches`. The default tab is About. An unknown tab value shows About. Links use `prefetch={false}`. Each tab shows only its own sections, but the page still makes one `getPageRows` call (decision 019) and filters the rows by section and type. Tabs must work with a keyboard and a screen reader (a labelled `nav`, `aria-current` on the active link) and on a 360 px phone with touch targets of at least 44 px.
* A tab with nothing the viewer may see is still shown, with a short neutral line, for every viewer, so the tab bar never reveals that hidden content exists. The owner sees the add prompt instead.
* The View as preview uses the same tab bar and the same `SectionList`, so the preview and the real page cannot drift.
* Where each piece of the mockup is captured in the plan, so nothing is lost: About (spec 02, done), Vouches (spec 05, done), Gallery, Blog and the Update card with its photo, place and expiry (this spec), stories (spec 08, a separate 24 hour feature), the Listening activity card (Last.fm, spec 13), notifications (spec 07), messages (spec 12, stretch). The visual polish of the whole page is a later pass, recorded in `docs/future-features.md`.

* Register three renderers in the Section_Registry: `writing`, `gallery` and `status`. They are pure display components that take plain props. The profile page and the View as preview keep using the one shared `SectionList` (decision 019), with the section list extended. Stories stay on the Generic_Card until their spec.
* The Update card sits in the header area above the tabs, as in the mockup, and is not a tab.
* The page already sends `Cache-Control: private, no-store` and stays out of the service worker cache. Keep it that way, and check the new routes (editor, gallery screen, post page) get the right headers. Say what you changed. A missing handle and a hidden one must still look the same. For a post page, a missing post and a post by a profile that does not exist must look the same.
* A missing or forbidden photo, post or status must never reveal that it exists.

**5. Navigation and entry points**

* The mockup's bottom bar has five items (home, search, messages, notifications, profile). That navigation is planned later, so do not build it here. Add links to the signed in shell for Gallery and Write (or one Posts link), next to Connections, Circles and Vouches. Keep the shell usable on a 360 px phone. The nav is already crowded, so propose a layout in the design (a "More" menu is acceptable; five floating buttons are planned later in the home and navigation work, not here).
* Every new top level route is a reserved handle. Add one migration reserving them all, extend the pgTAP counts as in specs 01, 02 and 05, and make `src/lib/supabase/reserved-handles.test.ts` pass.
* Add every new `(app)` route to `network-only.ts`, the signed out redirect and the robots disallow list. The public post page is not in the signed out redirect.

**6. English and Swahili**

* Every string in English and Swahili with identical keys (the parity hook checks it). Natural Swahili. List all new Swahili strings in the pull request so I can review them. The second native speaker check still applies before launch. Post text, captions and status text are user content and are never translated.

**7. Security and privacy baseline**

* Validate every input with Zod on the server: titles, bodies, captions (trim, length, strip control characters), status text, the emoji (one grapheme), audience, circle ids (uuid), item ids, file size and type. Server actions for writes. Generic error messages to users. Map every database error code through the Error_Map.
* Every write is performed as the acting profile, checked on the server with the existing helper, never from the client.
* Never use `dangerouslySetInnerHTML` on post, caption or status text. Render it as text.
* Never read `content_items` directly for the page. The profile page uses `getPageRows` (decision 019). The owner's own screens (the post list, the gallery list) may read the owner's items through the granted columns, but never `item_circles`, `circles.private_name` or the member label. For an item's audience and circle ids use `item_audience`.
* No new `NEXT_PUBLIC_` variable. No secret key outside `admin.ts`.
* Do not log post, caption or status text, file names or ids of private items. Log only an error name.
* Posting or changing content must create no notification. Confirm this against the database and add a test. (No notification types exist for content.) Circle silence rules apply: nothing the app does may tell someone which circles an item was shared to.
* The files are user generated. Note the abuse and reporting gap already recorded in `docs/LEGAL.md` for photos and posts, and do not try to solve it here. Check whether the 18 plus rule and the Terms need a line about user uploads and report back.
* The Update expiry, photo and place need one migration (area 3), and the reserved handles need another. Do not add any other database migration unless you find a real gap. If you do, tell me before applying it and add a pgTAP test with it. The database already passed its property tests, so do not run them in this spec.

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* To review the sections by eye I need demo content: for example Amina with a post, a status and photos at each audience (public, connections, one for a circle), and Brian as a connection who is in that circle, and a stranger view. If the existing seed does not have them, list exactly what you need and ask me before you touch `supabase/seed/`. Do not run any seed against the hosted project without my approval. Demo images must be invented or licence free, never a real person's photo.

## Tests

* Vitest unit tests: the Zod schemas (every bound, control characters, one emoji, circle ids), the status replace and clear logic, the image pipeline helpers that are pure (type detection by bytes, size limits, the resize target), the mapping of every content error code to a message, the view models for a post row, a photo card and a status line, the registry lookups for the three new keys, and that the real page and the preview use the same section component. Keep pure logic free of React.
* A silence test in the style of specs 02, 04 and 05, scanning the new feature folders and routes: no direct `content_items` read for the page, no `can_view` call from the app, no `item_circles` or circle name read, no admin client import, no `dangerouslySetInnerHTML`, no post, caption or status text in a `console` call, no `<Link>` without `prefetch={false}` where prefetching could reveal anything.
* pgTAP for every migration you add (at least the expiry, details and storage kind changes, including a status that expires, a status that cannot exceed 14 days, a story that stays 24 hours, a status photo path in the wrong folder or kind, and the API unable to write or extend `expires_at`). **Do not run the property tests** (`tests/property/`) at any point in this spec, not per task and not before the pull request. Say in the pull request that they were skipped on my instruction and that the expiry guard change is covered by pgTAP only.
* Storage checks against the hosted project with temporary data, cleaned up afterwards: an upload to the wrong bucket or kind is refused, an upload under another profile's folder is refused, a signed URL for a connections only photo works for a connection and fails for a stranger, and a deleted item's file is gone. Report the result and leave no test data behind.
* Playwright smoke tests: the new `(app)` routes redirect to `/sign-in?next=...` when signed out and carry `Cache-Control: private, no-store`, the public post page opens signed out, a missing post gives the shared 404, a signed out visit to a profile with public content shows only the public sections, and the service worker does not cache the new routes or any signed URL. A signed in flow is optional; do it only with a seeded demo login that exposes no secrets, otherwise record the skip and why, as in specs 02 to 05.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite, and the advisors. The advisor baseline is 6 `anon` and 28 `authenticated` function warnings plus leaked password protection, unless a migration here changes it. Anything new is a finding.

## Documents to update at the end

* `AGENTS.md` commands, if any changed.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state (new routes, the three renderers, the upload and signed URL path), `docs/SECURITY.md` for the new routes, the upload checks, EXIF removal, signed URL handling and the silence rules, `docs/DATABASE.md` only if you added a migration.
* `docs/LEGAL.md`: add that posts, photos and statuses are user content and fall under the existing abuse and reporting gap, and any Terms line you recommend.
* `docs/future-features.md`: update the blogging entries according to what I decide below.
* `docs/decisions/023-...md` onward for any meaningful choice (for example the upload pipeline, the post route, where the Update is set, the Update expiry and why it reverses spec 00 Requirement 11.14, how signed URLs are made and kept out of caches).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (what a photo, post or status can reveal to strangers, connections and circle members, signed URL lifetime and caching, EXIF and location data, notification content, the page cache, file deletion), `security-reviewer` (the upload path, type checking, the new routes, the server actions and the text rendering), and `design-reviewer` (screenshots of the editor, the post page, the gallery screen with photos at each audience, the status control, and a profile page showing status, Writing and Gallery for the owner, a connection and a stranger, plus the empty states and the View as preview of the same page, light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: whether to add drafts, slugs and tags now (one migration, one pgTAP file, as `docs/future-features.md` describes) or leave them, the post page route and whether the Writing section on the page shows full posts or excerpts with a link, whether a post can have images inside its body or only a cover, where the status is set and how it looks in the header, whether the status audience is chosen per status or remembered, how many photos a page shows before a Show all link (and whether that is a cap with a native `<details>` as for endorsements), the upload limits and the resize target, whether to compress on the phone before upload or only on the server, whether a deleted photo is removed from storage immediately, whether businesses get the same three sections, the Update expiry presets and whether "no expiry" stays allowed, whether the owner sees an expired Update marked as expired or not at all, whether the Update audience is chosen per Update or remembered, what the place field accepts, how a replaced, cleared or expired Update photo is removed from storage, whether the Gallery tab replaces the grid on About or About stays text only, how the tab bar behaves on a business profile, whether the "See all" link opens a longer grid on the same tab or a separate screen, which parts of the mockup are out of scope because the database has nothing for them (the verified tick, the Online dot, the Contact button, mutual connections and "Vouched for by" avatars, the Message button, and the Listening card, which belongs to the last Last.fm spec), and how the shell navigation fits the new links on a 360 px phone.
* Add a short entry to `docs/future-features.md` called "Profile page layout polish": match the mockup (cover banner, header card, status card, tab bar, gallery grid, bottom navigation) after the functional specs are done, listing what each part needs from the database or earlier specs.
* Design: the editor and gallery routes, the upload pipeline from the browser to storage and the database row (and what happens if one half fails, so no orphan file or row is left), how EXIF is removed, how signed URLs are made and kept out of caches, how `page_items` rows become the three sections, how the real page and the preview share one component, how the Update replace works as one call, how the expiry is set from a chosen duration without the API writing `expires_at`, how an expired Update and its photo become unreadable, the caching of the new routes, and how the silence rules are checked. Include correctness properties only where they are real invariants (for example: the page renders exactly the rows `page_items` returns; no photo is ever shown to a viewer for whom `can_view` is false; a signed URL is never created for a file the viewer cannot see; a stored image never contains location data; a profile never has more than one status; an Update never has an expiry beyond 14 days; an expired Update is visible to nobody but its owner).
* Tasks: small, ordered, each ending with passing checks. Order: branch, reserved handles migration, the Update expiry, details and storage kind migration with its pgTAP file (stop and tell me the plan first), pure logic (schemas, Update logic, image checks, view models), storage helpers and signed URLs, Update screen and actions, writing editor, actions and post page, gallery upload, list and actions, the three renderers and the registry, the profile page sections and caching, navigation, translations, tests, documents, reviews, pull request. Mark the tasks that need me.
* The Kiroween deadline is 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi). Keep every task small, say in the design which pieces can be cut first if time runs out (for example the larger photo dialog or the post list excerpts), and never cut the privacy checks or the reviews.
* Follow the build diary and commit rules in structure.md and git.md.
