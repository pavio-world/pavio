# Implementation Plan: 03 View As

## Overview

This plan builds the View as screen on top of the Spec 00 database, the Spec 01 shell and the Spec 02 profile page, on the branch `spec/03-view-as`. There is no database migration, no reserved handle migration and no pgTAP test: `view_as`, `my_relationships`, `circles` and `circle_members` already exist, and `/view-as` has a hyphen so it never needs a reserved handle. The plan starts with the types and the Error_Map row, then the pure logic (viewer options, viewer validation, circle filter, row grouping, story label, excerpt, banner text, preview state), then the section renderer registry with the Generic_Card, the shared `ProfileHeader`, the route plumbing, the server queries, the picker, the banner, the preview route and the View as entry on the profile page. It ends with translations, the source scan and Playwright tests, the final checks (including the existing `view-as.property.test.ts`, once), the documents, the three reviewers and the pull request.

Implementation languages: TypeScript (strict) with Next.js App Router and React.

There are no property-based tests in this spec (Req 24.1). The four correctness properties of the design are checked by example based unit tests over tables of inputs, and are named in the tasks that write them. All unit tests are required. Component markup tests use `renderToStaticMarkup(createElement(...))` inside `.test.ts` files, because the unit project includes only `src/**/*.test.ts`.

Tasks marked **Needs Dominic** stop for his decision, his accounts or his merge. At such a task, do only the first step, show Dominic what he must decide, and wait for his answer before continuing. Never invent, print or ask for a credential. Never edit `.env` or `.env.local`. Never touch `supabase/seed/`, run a seed, or edit hosted auth data without his approval.

Every task ends with the **Close-out** in Notes. Every new interface string is added to `en.ts` and `sw.ts` together, in the task that first uses it, with identical keys.

## Tasks

- [x] 1. Branch and working tree
  - [x] 1.1 Verify the branch and the clean state
    - Run `git branch --show-current` and confirm it prints `spec/03-view-as` (the branch already exists; do not create it)
    - Run `git status` and confirm the only changes are the untracked `.kiro/specs/03-view-as/` files and `docs/kiro-prompts/03-view-as.md`; run `git log --oneline -3` and confirm the branch contains the merged Spec 02 pull request (#4)
    - If anything else is modified or the branch differs, **Needs Dominic**: show `git status` and wait. Never stash, reset or discard
    - _Requirements: 28.1_

  - [x] 1.2 Commit the spec documents and push the branch
    - Stage `.kiro/specs/03-view-as/requirements.md`, `design.md`, `tasks.md` and `.config.kiro` by path; check `git diff --staged`; commit as `docs(kiro): add spec 03 view as documents`
    - Ask Dominic in the same message whether to also commit `docs/kiro-prompts/03-view-as.md` as `docs(kiro): add spec 03 prompt`; do what he answers
    - Close-out, then `git push -u origin spec/03-view-as`
    - _Requirements: 28.1, 28.6_

- [ ] 2. Types and the Error_Map row
  - [x] 2.1 Add the view-as types
    - Add `src/features/view-as/types.ts` with `ViewAsRow` (nullable fields spelled out, `section` as an open `string`, no field for a circle id, circle name or `hidden_by_subject`), `ViewerKind`, `ViewerOption`, `SimulatedViewer`, `SectionGroups` and `PreviewState`, as in design section 3; derive `Enums` from `Database["public"]["Enums"]` in `src/lib/supabase/types.ts`
    - Run `npm run typecheck`; assigning the generated `view_as` `Returns` rows to `ViewAsRow[]` must type check without a cast
    - Commit: `feat(view-as): add view as row and viewer types` (scope `view-as`)
    - Close-out
    - _Requirements: 8.4, 9.5, 15.7_

  - [x] 2.2 Map `view_as.not_owner` and add `viewAsErrorKey`
    - Edit `src/lib/supabase/errors.ts`: add the row `["PT403", "view_as.not_owner", { kind: "message", key: "viewAs.error.notOwner" }]` to the Error_Map; change nothing else in the file
    - Add `src/features/view-as/error-key.ts` with `viewAsErrorKey(error)`: runs `mapDbError`, returns `result.key` for `message`, `field` and `generic`, and `"error.generic"` for `alreadyDone` and `redirectHome`
    - Add `viewAs.error.notOwner` to `en.ts` and `sw.ts`
    - Extend `src/lib/supabase/errors.test.ts` (`PT403 view_as.not_owner` gives `viewAs.error.notOwner`, an unknown error gives `error.generic`) and add `src/features/view-as/error-key.test.ts` (the same two cases plus `alreadyDone` and `redirectHome` giving `error.generic`, and no result containing the input message)
    - Commits: `feat(view-as): map view_as not_owner error` (scope `view-as`); `test(view-as): unit test view as error mapping`
    - Close-out
    - _Requirements: 3.6, 15.5, 15.8, 19.7, 20.3, 20.4, 22.8_

- [ ] 3. Viewer validation and picker logic
  - [~] 3.1 Add the Option_Builder with tests
    - Add `src/features/view-as/options.ts` with `buildViewerOptions(rows, actingType)` as in design section 4: keep accepted connections (kind `connection`) and, for a business, incoming follows (kind `follower`); drop pending, declined, outgoing follows and incoming follows on a person page; map to `{ profileId, kind, displayName, handle }`; keep the first row per `profileId`; sort by display name (`localeCompare(b, "en")`) then `profileId`. Import `RelationshipRow` as a type only from `src/features/relationships/queries`; no database, network or React import
    - Add `src/features/view-as/options.test.ts`: a person with accepted, pending and declined connections and an outgoing follow; a business with accepted connections, incoming followers and a pending request; an incoming follow on a person page dropped; duplicates; order by name then id; a person with no connections and a business with no followers give an empty list
    - Commits: `feat(view-as): add viewer option builder` (scope `view-as`); `test(view-as): unit test viewer option builder`
    - Close-out
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.11, 22.2, 22.3, 22.11_

  - [~] 3.2 Add the Viewer_Resolver with tests
    - Add `src/features/view-as/resolve-viewer.ts` with `resolveViewer(raw: unknown, options)` returning `{ viewer, invalid }` and `simulatedViewerId(viewer): string | null`, as in design section 4: absent or `""` gives the stranger with `invalid: false`; a non string (including an array), a string that fails `uuidSchema` from `src/lib/validation.ts`, or a uuid (compared in lower case) that equals no option's `profileId` gives the stranger with `invalid: true`; a match returns the option object from the list, so the id that reaches the database is the database's own value, never the raw string. No database, network or React import
    - Add `src/features/view-as/resolve-viewer.test.ts`: an accepted connection; a business follower; an unknown uuid; the uuid of a pending connection and of a declined one; an outgoing follow; a malformed value; an empty string (stranger, no notice); an absent value; an array value; the Acting_Profile's own id; the id of another managed profile; an upper case uuid that matches (the returned id is the option's id in its stored case); `simulatedViewerId` for a stranger and for an option. Check that every case except the first two and the upper case match returns the stranger
    - **Property 2 (An invalid simulated viewer never reaches view_as)** is checked here by the table above, as example tests
    - Commits: `feat(view-as): add simulated viewer resolver` (scope `view-as`); `test(view-as): unit test simulated viewer validation`
    - Close-out
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.10, 6.11, 22.1, 22.11_

  - [~] 3.3 Add the Circle_Filter builder with tests
    - Add `src/features/view-as/picker/circle-filter.ts` with `CircleFilterEntry = { key; label; memberIds }` and `buildCircleFilter(circles, members, options, allFollowersLabel)` as in design section 11: keys `c0`, `c1`, ... by position (no circle uuid leaves the server); the label is `allFollowersLabel` for the all followers circle and `private_name` otherwise; ordinary circle members are limited to Eligible_Viewers; the all followers circle gets the ids of the `follower` options; every circle is listed, including one with no eligible member. No React or database import
    - Add `src/features/view-as/picker/circle-filter.test.ts`: opaque keys, labels, members limited to Eligible_Viewers, the all followers circle with the translated label and the follower ids, an empty circle kept, and a profile in several circles appearing in each member list but only once in `options`
    - Commits: `feat(view-as): add circle filter builder` (scope `view-as`); `test(view-as): unit test circle filter builder`
    - Close-out
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.8, 5.9, 6.8, 22.11_

- [ ] 4. Rows, labels, banner text and preview state
  - [~] 4.1 Add the Row_Grouper with tests
    - Add `src/features/view-as/group-rows.ts` with `groupRows(rows)`: one pass, rows go to `content`, `top8`, `received` or `other` by `section`, returned order kept inside each group; no row dropped, changed or reordered; no React or database import
    - Add `src/features/view-as/group-rows.test.ts`: all three sections; an empty list; an unknown section into `other`; order kept inside each group; rows in equals rows out
    - **Property 1 (the preview renders exactly the rows view_as returns), grouping half**, is checked here as example tests; the markup half is in task 5.3
    - Commits: `feat(view-as): add row grouper` (scope `view-as`); `test(view-as): unit test row grouper`
    - Close-out
    - _Requirements: 8.4, 9.1, 9.2, 9.4, 9.5, 22.4, 22.11_

  - [~] 4.2 Add the story label, excerpt and date helpers with tests
    - Add `src/features/view-as/story-label.ts` with `storyLabelText(row, lang)` as in design section 8: `member_label` returns `story_label_text` when it has non blank text, else `null`; `only_for_you` and `shared_with_you` return the translated strings; a null kind returns `null`; no label is computed by the app
    - Add `src/features/view-as/excerpt.ts` with `excerptOf(row, max = 140)` using only the allow list of design section 7 (`details.title` for writing, `details.caption` for gallery, `details.text` for status and story, `body` for `top8` and `received`, `body` otherwise); a blank or non string source gives `null`; a longer value is cut at `max` code points with `Array.from` and ends with `…`; and `formatCardDate(iso, lang)` using `Intl.DateTimeFormat` with `dateStyle: "medium"` and `timeZone: "Africa/Nairobi"` (add the one line comment `shortcut: one fixed zone because no per user time zone is stored; upgrade when profiles get a time zone.`)
    - Add `viewAs.story.onlyForYou` and `viewAs.story.sharedWithYou` to `en.ts` and `sw.ts`
    - Add `story-label.test.ts` (`member_label`, `only_for_you`, `shared_with_you`, null kind, blank member label; English and Swahili) and `excerpt.test.ts` (each content type; vouch body; missing and blank values; truncation at 140 code points with an emoji at the cut; `image_path`, `cover_image_path` and `background` never appear in the output; the date format in both languages)
    - Commits: `feat(view-as): add story label and excerpt helpers` (scope `view-as`); `test(view-as): unit test story label and excerpt helpers`
    - Close-out
    - _Requirements: 10.7, 10.8, 10.10, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 22.9, 22.11_

  - [~] 4.3 Add the banner text and Preview_State_Function with tests
    - Add `src/features/view-as/banner.ts` with `bannerParts(viewer, lang)` returning `{ prefix, who }` (`viewAs.banner.prefix`, then `viewAs.banner.stranger` or the display name) and `bannerText` joining them with a space; no circle data in the output
    - Add `src/features/view-as/preview-state.ts` with `previewState(input)` as in design section 9: an error input gives `{ kind: "error" }`, no rows gives `{ kind: "empty" }`, rows give `{ kind: viewer.kind }` with `groupRows(rows)`
    - Add `viewAs.banner.prefix` ("Previewing as" / "Unahakiki kama") and `viewAs.banner.stranger` ("a stranger" / "mgeni") to both string files
    - Add `banner.test.ts` (English and Swahili for the stranger, a connection and a follower; the text contains the display name and no circle name) and `preview-state.test.ts` (one state each for `stranger`, `connection`, `follower`, `empty`, `error`)
    - Commits: `feat(view-as): add banner text and preview state functions` (scope `view-as`); `test(view-as): unit test banner text and preview state`
    - Close-out
    - _Requirements: 13.2, 13.3, 13.8, 15.2, 15.7, 22.6, 22.7, 22.11_

- [ ] 5. Section renderer registry
  - [~] 5.1 Build the Generic_Card and confirm JSX compiles under the unit project
    - Add `src/features/view-as/generic-card.tsx` (pure server component, plain props): an `<article>` with the translated type name, `<time dateTime>` with `formatCardDate`, for a `top8` row the line `viewAs.card.about` plus `subjectName`, for a `received` row `viewAs.card.from` plus `authorName`, a null name showing `viewAs.card.unknownName`, the `excerptOf` text as plain text in `<p class="whitespace-pre-line break-words">`, and the `storyLabelText` when present. It reads no `audience`, renders no storage path, signed URL, raw `details` or HTML, and has no inline `style` attribute
    - Add `src/features/view-as/generic-card.test.ts`: **this is the first component test and it confirms that `.tsx` files compile in the unit project** (`tsconfig` has `jsx: react-jsx`); render with `renderToStaticMarkup(createElement(GenericCard, props))`. If it fails to compile, make the one config change in `vitest.config.*` in the same commit and say so in the DEVLOG entry
    - Test cases: type, date and excerpt shown; the vouch name lines and the placeholder; a story label shown for each kind; a row whose `details` holds `image_path`, `cover_image_path` and `background` renders none of those values and no raw JSON; the markup contains no `audience` value
    - Add the `viewAs.type.*` (writing, gallery, status, story, top8, received, other) and `viewAs.card.*` (about, from, unknownName) keys to both string files
    - Commits: `feat(view-as): add generic card renderer` (scope `view-as`); `test(view-as): unit test generic card markup`
    - Close-out
    - _Requirements: 8.6, 8.8, 10.3, 10.7, 10.8, 10.9, 10.10, 11.1, 11.2, 11.4, 11.5_

  - [~] 5.2 Add the registry and lookup with tests
    - Add `src/features/view-as/registry.ts` with `RendererProps` (`row`, `lang`, `authorName`, `subjectName`), `SectionRenderer`, `RegistryKey` (`writing`, `gallery`, `status`, `story`, `top8`, `received`), `Registry`, `RENDERERS` (empty in this spec) and `lookupRenderer(section, contentType, registry = RENDERERS)`: the key is the content type for a `content` row and the section name for `top8` and `received`; any other combination, and any key with no entry, returns the `GenericCard`. The file imports no Supabase client, no Server_Action and does not read `audience`. Add the one line comment `shortcut: RendererProps carries only row, language and two names; extend it additively when the first image renderer arrives.`
    - Add `src/features/view-as/registry.test.ts`: a registered key (passed through the `registry` argument) returns that entry; an unknown content type and an unknown section return the `GenericCard`; `RENDERERS` is empty
    - Commits: `feat(view-as): add section renderer registry` (scope `view-as`); `test(view-as): unit test registry lookup and fallback`
    - Close-out
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 22.5, 22.11_

  - [~] 5.3 Build the SectionList with tests
    - Add `src/features/view-as/section-list.tsx` (server component, props `groups`, `names`, `lang`): in the order `content`, `top8`, `received` render a `<section aria-labelledby>` with an `<h2>` from `viewAs.section.*`, always shown; an empty section shows `viewAs.empty` and no count or hint; a section with rows shows a `<ul>` with one `<li>` per row, each rendered by `lookupRenderer(row.section, row.content_type)`; a fourth `viewAs.section.other` section appears only when `other` has rows, rendered by the Generic_Card
    - Add `viewAs.section.*` (content, top8, received, other) and `viewAs.empty` to both string files
    - Add `src/features/view-as/section-list.test.ts`: **Property 1 (the preview renders exactly the rows view_as returns)**: one `<li>` per row for a mixed list, three headings with empty lines for an empty list, `other` only when non empty, no count or placeholder for rows the database did not return, and two renders that differ only in absent rows being identical; **Property 3 (no private circle name or circle id in anything rendered for a simulated viewer)**: render with rows that carry story labels and check the markup holds no `private_name` or circle uuid supplied to the test
    - Commits: `feat(view-as): add section list renderer` (scope `view-as`); `test(view-as): unit test section list markup`
    - Close-out
    - _Requirements: 8.4, 9.2, 9.3, 9.4, 9.6, 15.1, 15.2, 15.3, 16.1, 16.2, 16.3_

- [ ] 6. Shared profile header
  - [~] 6.1 Extract `ProfileHeader` from `public-profile.tsx`
    - Add `src/features/profiles/profile-header.tsx` (`ProfileHeader({ profile, counts, lang })`) holding the header block of `public-profile.tsx` moved unchanged: avatar, display name, handle, category and location, bio, tags and counts, with the same rules for empty values. `public-profile.tsx` renders `<main>`, `ProfileHeader`, the button and the edit link; keep the `Profile` type derived from `getPublicProfile`
    - Behaviour of `/[handle]` must not change for any viewer. Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e`; the existing `/amina` and `/kahawacorner` tests in `tests/e2e/profile-and-gates.spec.ts` must still pass
    - Commit: `refactor(profiles): extract profile header for reuse` (scope `profiles`)
    - Close-out
    - _Requirements: 12.1, 12.3, 1.7_

- [ ] 7. Route plumbing
  - [~] 7.1 Gate, no-store and cache bypass for `/view-as`
    - Edit `APP_ROUTES` in `src/proxy.ts` to add `"/view-as"`; the prefix match must redirect `/view-as?viewer=<uuid>` and `/view-as/x` with the exact path and query in `next`
    - Edit `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts` to add `"/view-as"`
    - Edit `src/app/robots.ts` to add `"/view-as"` to `disallow`; leave `src/app/sitemap.ts` unchanged
    - Extend `src/proxy.test.ts`: `isAppRoute` accepts `/view-as` and `/view-as/x` and rejects `/view-asx`; a signed in request gets `Cache-Control: private, no-store`; a signed out request for `/view-as?viewer=<uuid>` redirects to `/sign-in?next=` with the exact path and query. Extend `src/lib/pwa/network-only.test.ts` (`/view-as` and `/view-as/x` are network only). Add `src/app/robots.test.ts`: `disallow` holds `/view-as` and the sitemap lists no `/view-as`
    - Add no reserved handle: `view-as` does not match `^[a-z][a-z0-9_]{2,29}$`; run `src/lib/supabase/reserved-handles.test.ts` and confirm it passes without change
    - Commits: `feat(view-as): gate and cache-bypass the view-as route` (scope `view-as`); `feat(pwa): bypass service worker cache for view-as` (scope `pwa`); `test(view-as): unit test view-as route prefixes, robots and sitemap`
    - Close-out (run `npm run build`)
    - _Requirements: 2.2, 2.3, 2.6, 2.7, 18.1, 18.2, 18.3, 18.4, 18.5, 23.2_

- [ ] 8. Server queries and the picker
  - [~] 8.1 Add the view_as and display name queries
    - Add `src/features/view-as/queries.ts` (`import "server-only"`) with `getViewAsRows(ownerId, viewerId)` and `getDisplayNames(ids)` as in design section 5. `getViewAsRows` calls `createClient()` from `src/lib/supabase/server.ts` and `rpc("view_as", { p_owner_profile_id, p_simulated_viewer })` once; the one commented cast on the stand in viewer argument is `// shortcut: generated Args types the stand-in viewer as string; the function accepts null for a stranger.`; on error it calls `logDbError("view-as.rows", error)` and returns `{ ok: false, messageKey: viewAsErrorKey(error) }`. `getDisplayNames` runs one `from("profiles").select("id, display_name").in("id", ids)`, returns an empty map on error after `logDbError`, and carries the comment `shortcut: .in() puts the ids in the URL, which holds about 150 uuids; chunk the ids or use a function if one page can pass that.`
    - The file calls no `can_view`, `page_items`, `story_label` or `record_profile_view` and selects from no `content_items`, `vouches`, `item_circles` or `story_views`; it logs scope and code only
    - Run `npm run typecheck`
    - Commit: `feat(view-as): add view_as and display name queries` (scope `view-as`)
    - Close-out
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.6, 8.8, 15.5, 17.2, 17.6, 20.2, 20.6, 20.7_

  - [~] 8.2 Add the picker data reads
    - Add `src/features/view-as/picker/picker-data.ts` (`import "server-only"`), the only module outside `features/circles` that imports `@/features/circles/queries`: `listCircles(actingId)` plus one `from("circle_members").select("circle_id, member_profile_id").in("circle_id", ids)` for the ordinary circles; on any error log the code through `logDbError`, return no circles, and let the page show the picker without the Circle_Filter
    - Run `npm run typecheck`
    - Commit: `feat(view-as): add circle data reads for the viewer picker` (scope `view-as`)
    - Close-out
    - _Requirements: 5.2, 5.3, 5.5, 5.7, 17.4, 20.7_

  - [~] 8.3 Build the ViewerPicker with tests
    - Add `src/features/view-as/picker/viewer-picker.tsx` (`"use client"`, props `options`, `circles`, `selectedId`, `lang`) as in design section 11: a `<form method="get" action="/view-as" id="viewer-picker" tabIndex={-1}>` with a `<fieldset>` and `<legend>`; the `viewAs.picker.strangerNote` line; the `viewAs.picker.noViewers` line (a separate string) when `options` is empty; a circle `<select id="circle-filter">` with no `name`, shown only when there are circles, whose choice narrows one flat list to that circle's `memberIds` (key `circleKey` remounts the viewer select); a native `<select id="viewer-select" name="viewer">` whose first option is "A stranger", with `defaultValue` the `selectedId` when visible, else `""`; the `viewAs.picker.circleEmpty` `role="status"` line when the filter leaves nothing; a submit `<button>`. Controls are `min-h-11` and `w-full` with a brand blue focus ring; no inline `style`; no write action import
    - Add `src/features/view-as/picker/viewer-picker.test.ts` (markup tests): **Property 3** (the private names appear only as option text for the Owner and no circle uuid appears anywhere); **Property 4** (the form has `method="get"` and exactly one named control, `viewer`); the selected option; the filter hidden when there are no circles; the `noViewers` line with only "A stranger"; the strangerNote line always present; the circle filter select has no `name` attribute
    - Add the `viewAs.picker.*` (legend, viewerLabel, stranger, strangerNote, noViewers, circleLabel, circleAll, circleEmpty, submit) and `viewAs.kind.*` (connection, follower) keys to both string files
    - Commits: `feat(view-as): add viewer picker with circle filter` (scope `view-as`); `test(view-as): unit test viewer picker markup`
    - Close-out
    - _Requirements: 4.1, 4.5, 4.8, 4.9, 4.10, 4.12, 4.13, 5.1, 5.6, 5.8, 5.9, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 14.4, 17.4_

- [ ] 9. Banner, disabled button and the preview route
  - [~] 9.1 Build the PreviewBanner and the disabled relationship button with tests
    - Add `src/features/view-as/preview-banner.tsx` (props `viewer`, `handle`, `lang`): a `<section aria-label>` (`viewAs.banner.label`), `sticky top-0 z-20`, a 2 px brand blue border, an eye icon from `lucide-react` with `aria-hidden`, the `bannerParts` text with the name in `<strong>`, the `viewAs.banner.note` line, a "Change viewer" `<a href="#viewer-picker">`, and a "Leave preview" `Button asChild` link to `/<handle>`; 44 px targets; no dismiss control; no circle data
    - Add `src/features/view-as/disabled-relationship-button.tsx` (props `pageType`, `lang`): a `<Button type="button" disabled aria-describedby="preview-button-note">` labelled `relationship.button.connect` on a person page and `relationship.button.follow` on a business page, and `<p id="preview-button-note">` with `viewAs.button.note`; it imports no action and never `relationship-button.tsx`
    - Add `preview-banner.test.ts` (labelled region, the prefix and the name, the note line, both links with their hrefs, no circle name, no dismiss button) and `disabled-relationship-button.test.ts` (**Property 4**: `disabled`, the same label and note for both viewer kinds, no `<a`, no `onclick`)
    - Add `viewAs.banner.label`, `.note`, `.change`, `.leave` and `viewAs.button.note` to both string files
    - Commits: `feat(view-as): add preview banner and disabled relationship button` (scope `view-as`); `test(view-as): unit test banner and disabled button markup`
    - Close-out
    - _Requirements: 12.4, 12.5, 12.6, 13.1, 13.2, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 14.1, 14.2, 14.3, 14.6, 14.7_

  - [~] 9.2 Build the Preview_Screen at `/view-as`
    - Add `src/app/(app)/view-as/page.tsx` (server component) with `export const metadata = { title: "Pavio", robots: { index: false, follow: false } }` (a static title with no name). Flow of design section "Request flow": `getActingContext()` (null redirects to `/onboarding`; the owner is `ctx.acting.profileId`; read no owner id from the URL, a form or a body); read `searchParams.viewer` as `unknown`; `getMyRelationships(acting.profileId)` inside `try/catch` (on error `logDbError("view-as.relationships", e)`, render only the "Leave preview" link and `<p role="alert">` with `error.generic`, and never call `view_as`); `buildViewerOptions`; `resolveViewer`; then in parallel `getViewAsRows(acting.profileId, simulatedViewerId(viewer))`, `getPublicProfile(acting.handle)` plus `getRelationshipCounts(acting.profileId)` (no row gives the generic error state) and the picker data; `getDisplayNames` for the distinct author and subject ids of the `top8` and `received` rows; `buildCircleFilter` with the translated `circles.allFollowers`; `previewState`
    - Render from the state only: `PreviewBanner`, the `<p role="status">` `viewAs.notice.notEligible` above the picker when `invalid` is true, `ViewerPicker`, then (not in the `error` state) `ProfileHeader`, `DisabledRelationshipButton` and `SectionList`; in the `error` state show `<p role="alert">` with the message in place of the sections, keeping the banner and picker. The page imports no write Server_Action, no `relationship-button`, no `admin`, calls no `can_view`, `page_items`, `story_label` or `record_profile_view`, and stores the last viewer nowhere
    - Add `src/app/(app)/view-as/loading.tsx` (async server component, `<p role="status">` with `viewAs.loading` in the Interface_Language); confirm in the first build that the async fallback compiles
    - Add `viewAs.loading` and `viewAs.notice.notEligible` to both string files
    - Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`
    - Commits: `feat(view-as): add preview screen at view-as route` (scope `view-as`); `feat(view-as): add preview loading state`
    - Close-out (include `npm run build`)
    - _Requirements: 2.1, 2.4, 2.5, 2.8, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.7, 4.13, 5.2, 6.4, 6.5, 6.9, 8.1, 8.2, 8.7, 12.1, 12.2, 12.3, 15.1, 15.2, 15.4, 15.5, 15.6, 15.8, 16.4, 16.5, 17.1, 17.4, 17.7, 20.1, 20.2, 20.7_

- [ ] 10. View as entry on the profile page
  - [~] 10.1 Show the View_As_Entry on your own page
    - Edit `src/app/(public)/[handle]/page.tsx`: in the same branch that sets `editHref` (`ctx.acting.profileId === profile.id`) also set `viewAsHref = "/view-as"`, from the same `getActingContext()` result and never from the `pavio_acting` cookie value; a managed profile that is not the Acting_Profile, a signed out visitor and a user who is not onboarded get none
    - Edit `src/features/profiles/public-profile.tsx`: add the prop `viewAsHref: string | null` and render, next to the edit link, `<Button asChild variant="link"><Link href={viewAsHref}>{t("viewAs.entry", lang)}</Link></Button>` (`h-11`, 44 px); nothing else on the page changes for any other viewer
    - Add `viewAs.entry` ("View as" / "Tazama kama") to both string files
    - If `PublicProfile` renders under the unit project without mocks, add a markup test: the link appears with `href="/view-as"` when `viewAsHref` is set and nowhere when it is `null`. If it cannot render without mocks, do not mock the page; record in the DEVLOG entry that the condition is covered by the privacy review and the e2e skip reason of task 12.3
    - Run `npm run typecheck`, `npm run build` and `npm run test:e2e` (the profile tests must still pass)
    - Commit: `feat(view-as): add view as entry to own profile page` (scope `view-as`)
    - Close-out
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

- [ ] 11. Translations
  - [~] 11.1 Check parity and list the new Swahili strings
    - Run the existing key parity unit test (`src/lib/i18n/index.test.ts`) and confirm `en.ts` and `sw.ts` have identical key sets and every new `viewAs.*` key is non empty; search `src/features/view-as`, `src/app/(app)/view-as` and the two edited profile files for any user visible literal that does not go through `t()` and move it into both files
    - Check the Swahili against the draft table in design section 14 and that it reads naturally for Kenyan readers (in particular "Top 8", "Uthibitisho", "Hadithi", "Ukurasani")
    - Write the list of every new Swahili string (key, English text, Swahili text) into a scratch section of `DEVLOG.md` for the pull request. The second native speaker check in `docs/LEGAL.md` stays open and is noted in the list
    - Commit: `feat(i18n): complete spec 03 english and swahili strings` (scope `i18n`; only if files changed)
    - Close-out
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 22.12_

  - [~] 11.2 **Needs Dominic:** review the Swahili strings
    - Show Dominic the list from task 11.1 and ask him to approve or correct each string. Do not change any string he has not corrected. Apply his corrections to `sw.ts` only, keeping the key set identical, and run the parity test
    - **STOP** and wait for his answer before continuing to task 12
    - Commit: `fix(i18n): apply reviewed swahili strings for view as` (scope `i18n`; only if he changed any)
    - _Requirements: 19.3, 19.4, 19.5_

- [ ] 12. Silence scan and Playwright tests
  - [~] 12.1 Add the source scan test
    - Add `src/features/view-as/silence.test.ts`, in the style of `src/features/circles/silence.test.ts`: read every non test source file under `src/features/view-as/` and `src/app/(app)/view-as/` and **fail on any match; there is no warn only mode**
    - Forbidden names by word boundary: `can_view`, `page_items`, `story_label`, `record_profile_view`, `content_items`, `item_circles`, `story_views`, `profile_views`, `search_appearances`, `notifications`, `admin`, and `from("vouches"` (`story_label_kind` and `story_label_text` must not match; comments in the scanned files avoid the forbidden names because the scan reads comments)
    - Forbidden imports: `relationships/actions`, `circles/actions`, `profiles/actions`, `business/actions`, `relationship-button`, `supabase/admin`; `@/features/circles` may be imported only by `picker/picker-data.ts`; `private_name`, `member_label`, `show_member_label` and `is_all_followers` may appear only under `picker/`
    - Also fail on: `cookies().set`, `localStorage` or `.insert(` (nothing remembered or written), `fetch(` or `sendBeacon` (no analytics), a `console.*` call that prints `.message`, and a page source that does not contain `index: false`
    - Run the scan against a deliberately bad fixture string inside the test to prove each rule fires, then against the real files
    - **Property 4 (the preview contains no control that writes data)** and **Property 3** are enforced here for the source tree
    - Commit: `test(view-as): add source scan that the preview is read only and silent` (scope `view-as`)
    - Close-out
    - _Requirements: 8.3, 14.2, 17.2, 17.5, 17.6, 20.6, 22.10_

  - [~] 12.2 Add the Playwright smoke test
    - Add `tests/e2e/view-as.spec.ts` (360 px and 1440 px projects): a signed out request for `/view-as`, `/view-as?viewer=<uuid>` and `/view-as/x` ends at `/sign-in` with `next` equal to the exact requested path and query
    - The `Cache-Control: private, no-store` header is **not** asserted here: a signed out redirect does not carry it. It is proven by the `isAppRoute` and `proxy` unit tests of task 7.1 (Req 23.2)
    - Run `npm run test:e2e` (set `E2E_PORT` if port 3000 is taken)
    - Commit: `test(view-as): add e2e smoke tests for the view as route gate` (scope `view-as`)
    - Close-out (include `npm run test:e2e`)
    - _Requirements: 23.1, 23.2, 23.5_

  - [~] 12.3 **Needs Dominic:** signed in review and demo login choice
    - Do not seed, sign in, change any auth data or touch `supabase/seed/`. The cast in `supabase/seed/cast.ts` already holds the data the review needs (Req 26.2), so no seed change is expected
    - Show Dominic these numbered steps and wait for his choice: (1) Seeded emails such as `amina@demo.pavio.world` cannot receive a magic link, and no login can be made without the secret key outside `supabase/seed/`; (2) Option A: Dominic signs in as himself, creates a small test page with a connection and a circle, and the design review works from code and signed out screens, as in Spec 02; (3) Option B: Dominic temporarily changes Amina's auth email in the Supabase dashboard to an inbox he controls, signs in, reviews the preview and changes it back (this edits hosted auth data and needs his explicit yes); (4) Option C: skip the signed in review and the signed in e2e test
    - If he chooses B and a demo login is then usable without exposing a secret, add the optional signed in flow to `tests/e2e/view-as.spec.ts` (open `/amina`, press View as, choose a stranger then a connection, check the banner text and the `Cache-Control: private, no-store` header on the `/view-as` response). Otherwise skip it and record the reason in the DEVLOG entry and the pull request, as in Spec 02. Never invent, print or log a credential
    - **STOP** at this step and wait for his answer before task 13
    - _Requirements: 23.3, 23.4, 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7_

  - [~] 12.4 Checkpoint: all checks pass
    - Ensure all tests pass, ask the user if questions arise. Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`; fix any failure at its cause and never weaken or delete a test
    - _Requirements: 25.4_

- [ ] 13. Final checks
  - [~] 13.1 Run every check and the existing property file once
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e`; all must pass
    - Check the security advisor (MCP `get_advisors` or `supabase db advisors --linked`): exactly the Advisor_Baseline of 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning; anything new is a finding to fix. Check the performance advisor shows nothing new
    - Run only `npx vitest run tests/property/view-as.property.test.ts`, once, as a long command with a long timeout (or as a background process and read its output). Never run `npm run test:property`; run no other property file and no pgTAP file, because no policy or function changed. If the file times out, run it alone again and record the clean result; if it fails, fix the cause and run it again, never weaken the test
    - Confirm no test data was left in the hosted database
    - No commit unless a fix was needed
    - _Requirements: 21.5, 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 25.1, 25.2, 25.3_

- [ ] 14. Documents
  - [~] 14.1 Update the project documents
    - `docs/ARCHITECTURE.md`: add `/view-as` to the route list, add `features/view-as` with the Section_Registry as the place later specs plug into, and correct the sentence that says every top level route needs a reserved word: it is true only for names that match the handle format `^[a-z][a-z0-9_]{2,29}$`
    - `docs/SECURITY.md`: the route, its caching (`private, no-store`, network only, robots disallow, no sitemap), the server side viewer validation, the no trace rule, and the note that a new preview style route needs an entry in the App_Route_List, the Network_Only_List and the `robots.ts` disallow list
    - `PROGRESS.md` and `DEVLOG.md`: final entry for the spec, including the skipped or run signed in e2e test with its reason and the result of `view-as.property.test.ts`
    - `AGENTS.md`: change only if a command or the advisor baseline changed (neither is expected). `docs/DATABASE.md`: no change, because there is no migration
    - Commit: `docs(kiro): update architecture, security and progress for spec 03` (scope `kiro`, or `docs`)
    - _Requirements: 27.1, 27.2, 27.3, 27.5_

  - [~] 14.2 Write the decision records
    - Write `docs/decisions/011-view-as-route-and-section-registry.md` (context, decision, consequences): route shape and why `view-as` needs no reserved handle; the one call to `view_as`; the `RENDERERS` map, `RendererProps`, `lookupRenderer` and the Generic_Card; the three steps a later spec follows to add a renderer; the `ProfileHeader` extraction; the known limit for image renderers
    - Write `docs/decisions/012-view-as-viewer-validation-and-circle-filter.md`: why the app validates the stand in viewer (the database accepts any uuid); `resolveViewer` and passing the option's id, not the raw string; the stranger fallback with one notice; why the Circle_Filter is client only with opaque keys and no circle id in any URL or request; the GET form
    - Write `docs/decisions/013-preview-is-read-only-by-construction.md`: no write imports, a disabled relationship button, `stable` functions, no remembered viewer, and the source scan that enforces it
    - Commit: `docs(kiro): record view as route, viewer validation and read only decisions` (scope `kiro`, or `docs`)
    - _Requirements: 27.4_

- [ ] 15. Reviews
  - [~] 15.1 Run the privacy-reviewer
    - Invoke `privacy-reviewer`. Ask it to verify explicitly: what the preview can reveal; that the owner comes from the Acting_As_Helper and `acts_as` is checked by the database; that the simulated viewer id is validated before the call; that previewing creates no record, by reading the live definitions of `view_as`, `private.page_items`, `private.can_view` and `private.story_label` and confirming each is `stable`; that no Private_Name or circle id reaches anything but the picker; that the registry and Generic_Card render no storage path; that the picker is only built for the owner
    - Fix every Critical and High finding in new atomic Conventional commits; save the report under `docs/reviews/03-privacy-review.md`
    - _Requirements: 17.3, 28.2, 28.3_

  - [~] 15.2 Run the security-reviewer
    - Invoke `security-reviewer` on the new route, the `viewer` query parameter, the server code, the caching headers and the Error_Map row. Fix every Critical and High finding in new commits; save the report under `docs/reviews/`
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 28.2, 28.4_

  - [~] 15.3 Run the design-reviewer with screenshots
    - Depends on the choice made in task 12.3. Start the app (ask Dominic to run `npm run dev` himself if it is not running) and invoke `design-reviewer` on the picker, the banner, the preview for each viewer state (stranger, connection, circle member, follower), an empty preview, the loading state and the error state, in light and dark mode, at 360 px and 1440 px. If task 12.3 ended with no usable signed in login, state which screens could not be reviewed live and why, and review those from code and markup tests
    - Fix every Critical and High finding in new commits; save the report and screenshots under `docs/reviews/03-design/`
    - _Requirements: 28.2, 28.5_

  - [~] 15.4 Re-run all three reviewers after any fix until clean
    - If any fix was made for a Critical or High finding in tasks 15.1 to 15.3, re-run the privacy-reviewer, the security-reviewer and the design-reviewer, fix again and repeat until all three return a clean pass with no open Critical or High finding. Run no reviewer after any other task
    - Then run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`; the advisors still show the Advisor_Baseline
    - _Requirements: 25.1, 28.7, 28.8_

- [ ] 16. Pull request
  - [~] 16.1 Open the pull request
    - Push `spec/03-view-as` with every commit staged by path as in `git.md`; open a pull request into `main` titled `Spec 03: View as` with the headings: **Summary**, **Spec** (link to `.kiro/specs/03-view-as/`), **Tasks completed** (the checklist), **Database changes** (none: no migration, no policy or function change; advisor result at 6 `anon` and 28 `authenticated` plus leaked password protection), **Tests** (every suite and its result, including the single run of `view-as.property.test.ts` and the signed in e2e test run or skipped with its reason), **Reviews** (privacy, security and design reports with screenshots), **Notes** (decisions 011, 012 and 013, the GET form with a native select, the client only circle filter, the disabled relationship button label, the shortcut comments, every new Swahili string with key and English text for Dominic's review, and the open second native speaker check)
    - Use the `gh` CLI or the GitHub MCP tools; never push to `main`
    - _Requirements: 19.4, 28.6_

  - [~] 16.2 **Needs Dominic:** review and merge, then stop
    - Stop here. Tell Dominic the pull request is ready and ask him to review and merge it with a merge commit (not squash). Do not merge, do not start another spec, and do not touch `main`
    - After he merges: delete the branch and update local `main`
    - _Requirements: 28.6_

## Notes

- **Close-out for every task:**
  1. Run `npm run typecheck`, `npm test` and `npm run lint`; run `npm run build` when the task adds a route or changes `next.config.ts` or a route list; run `npm run test:e2e` when the task touches routes, the proxy or the profile page. Every check must pass.
  2. Add the DEVLOG.md entry (the build diary hook may add it; check it) and update PROGRESS.md with the current task, what changed, blockers and the next step. Commit both as `docs(kiro): log spec 03 task <n>`.
  3. Make the task's named commits, staging each path explicitly and checking `git status` and `git diff --staged` first. One logical change per commit; every commit leaves the project building and its tests passing.
  4. Push `spec/03-view-as` after every completed task.
  Never commit to `main`, never force push or amend pushed commits, never commit `.env` files.
- **No database work:** this spec adds no migration and no pgTAP test. If a real gap is found in `view_as` or `page_items`, stop, describe the gap and the proposed migration to Dominic, wait for his approval, and add a pgTAP test with the migration (Req 21.3). Follow the Migration_Workflow of `.kiro/steering/supabase.md` and update `docs/DATABASE.md` only in that case.
- **Property suite:** run only `tests/property/view-as.property.test.ts`, once, in task 13.1. No property-based tests are added. Never run `npm run test:property`.
- **Commit scopes:** `view-as` for the feature code and tests, `profiles` for the header extraction, `i18n` for string files, `pwa` for the network only list, `kiro` or `docs` for documents. Never combine unrelated changes in one commit.
- **Mapping of design properties:** Property 1 is checked in tasks 4.1 and 5.3; Property 2 in task 3.2; Property 3 in tasks 5.3, 8.3 and 12.1; Property 4 in tasks 8.3, 9.1 and 12.1.
- **Tests are required.** The earlier convention marks only fast-check property tests as optional with `*`; this spec has none, so no task is marked optional.
- Tasks run in order, one at a time, because they share one hosted database, one branch, `en.ts`, `sw.ts`, `DEVLOG.md` and `PROGRESS.md`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["3.1"] },
    { "id": 4, "tasks": ["3.2"] },
    { "id": 5, "tasks": ["3.3"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["4.3"] },
    { "id": 9, "tasks": ["5.1"] },
    { "id": 10, "tasks": ["5.2"] },
    { "id": 11, "tasks": ["5.3"] },
    { "id": 12, "tasks": ["6.1"] },
    { "id": 13, "tasks": ["7.1"] },
    { "id": 14, "tasks": ["8.1"] },
    { "id": 15, "tasks": ["8.2"] },
    { "id": 16, "tasks": ["8.3"] },
    { "id": 17, "tasks": ["9.1"] },
    { "id": 18, "tasks": ["9.2"] },
    { "id": 19, "tasks": ["10.1"] },
    { "id": 20, "tasks": ["11.1"] },
    { "id": 21, "tasks": ["11.2"] },
    { "id": 22, "tasks": ["12.1"] },
    { "id": 23, "tasks": ["12.2"] },
    { "id": 24, "tasks": ["12.3"] },
    { "id": 25, "tasks": ["12.4"] },
    { "id": 26, "tasks": ["13.1"] },
    { "id": 27, "tasks": ["14.1"] },
    { "id": 28, "tasks": ["14.2"] },
    { "id": 29, "tasks": ["15.1"] },
    { "id": 30, "tasks": ["15.2"] },
    { "id": 31, "tasks": ["15.3"] },
    { "id": 32, "tasks": ["15.4"] },
    { "id": 33, "tasks": ["16.1"] },
    { "id": 34, "tasks": ["16.2"] }
  ]
}
```
