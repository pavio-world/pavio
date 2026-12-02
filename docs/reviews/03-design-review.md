# Spec 03 design review (partial: signed out live, signed in from code)

Screenshots: `docs/reviews/03-design/` (`<screen>-<360|1440>-<light|dark>-<en|sw>.png`, 24 files). Screens: `amina`, `kahawacorner`, `viewas-gate` (`/view-as?viewer=<uuid>` after redirect to `/sign-in?next=...`). Taken from the dev server, so the grey square at the bottom left is the Next dev indicator.

## Blocker: screens not reviewed live
No signed in login exists (Dominic chose Option A). Minting a session would need the Supabase secret key outside `src/lib/supabase/admin.ts`, which privacy.md forbids, so I did not. These were NOT seen in a browser, only read in code and in their markup tests (16 files, 116 tests pass):
`src/app/(app)/view-as/page.tsx`, `loading.tsx`, `features/view-as/picker/viewer-picker.tsx`, `preview-banner.tsx`, `disabled-relationship-button.tsx`, `section-list.tsx`, `generic-card.tsx`. Sizes, heights and contrast below for those are computed from classes and tokens, not measured. Layout claims marked "est." need one look once a demo sign in exists.

## Findings

**High**
1. Dark mode: the "Change viewer" link is brand blue text on `surface-subtle`. `#2850F0` on `#2A2724` is 2.5:1 (needs 4.5:1 for 14px text); on the page canvas `#151413` it is 3.05:1. design-system.md requires `link-on-dark` (`#609AF8`, 5.3:1 on `#2A2724`) for small blue text. `src/features/view-as/preview-banner.tsx:27`. Fix: add `dark:text-link-on-dark`. The same mistake exists outside this spec at `src/app/(app)/layout.tsx:56` (nav pills) and `src/app/(app)/home/page.tsx:16`.

**Medium**
2. The sticky banner is tall and covers its own link target. At 360 px it holds a one or two line "Previewing as <name>", a two line note and a 44 px button row, est. 150 to 170 px, about a quarter of a phone viewport, and in Swahili the note and buttons are longer. "Change viewer" jumps to `#viewer-picker`, whose `scroll-mt-24` is 96 px, so the picker legend and note land under the banner. `preview-banner.tsx:15`, `viewer-picker.tsx:30`. Fix: make only a one line bar sticky (eye, name, Leave), keep the note in normal flow, and set `scroll-mt` above the sticky height (about `scroll-mt-20` for a 56 px bar). Backdrop blur on a sticky element is also a cost on mid range Android; the design system allows it here, so drop the blur if scrolling janks.
3. Preview does not match the real page. (a) Width: preview `max-w-2xl` (`page.tsx:40`, `loading.tsx:7`), real page `w-full max-w-3xl` (`public-profile.tsx:36`), so text wraps differently at 1440. (b) The real CTA is a full width pill at 360 px (see `amina-360-light-en.png`); the preview button is `items-start` and hugs its label (`disabled-relationship-button.tsx:10`). The owner is judging "what they see" with a different layout. Fix: same max width, drop `items-start` from the wrapper (keep the note below).
4. Error and notice messages are bare paragraphs with no tint, icon or border: `page.tsx:46`, `:92`, `:100`. Design tokens `error` (`#9E2626` on `#FBE8E8`) and `info` exist and the spec 02 review (item 4) raised the same. In `failed()` the Leave button sits above the error, so the error reads as an afterthought; put the message first. `role="status"` on the not-eligible notice (`:92`) is not announced on load, and it is the explanation for why the preview shows a stranger; use a tinted info box.
5. Empty state repeats. A stranger viewing a sparse page gets "This viewer sees nothing here yet." under each of three headings (`section-list.tsx:26`). Fix: when all groups are empty render one message under the picker; keep per section lines only when some sections have rows.
6. `GenericCard` is visually flat and off tokens. `rounded-lg border p-4` (`generic-card.tsx:32`): `--radius-lg` is not defined in `globals.css`, so this is Tailwind's 8 px, not the 12 px `rounded-card`; no `bg-card`; border is the 1.36:1 hairline (spec 02 item 8). Every row looks the same, with the type only as a 14 px label (`:34`). Fix: `rounded-card border bg-card`, and give the type a small pill. The story label (`:39`), the point of the preview, is plain 14 px text; give it a visible chip.
7. The submit button is hand made (`viewer-picker.tsx:77-78`): no hover, pressed or disabled state, while `Button` exists and gives all of them (the spec 02 High 2 pattern again). Fix: `<Button type="submit" className="w-full">`. The selects use `rounded-md` (`:16`, 6 px); check `Input` and use the same radius.
8. `loading.tsx` is one plain line of text. Every viewer change is a full GET navigation, so the whole page, banner included, is replaced by "Loading preview…" and then redrawn, which flashes and shifts layout. Fix: a skeleton with the banner height and picker height, or keep the picker visible.

**Low**
9. Long names can overflow at 360 px. Banner name `<strong>` in a flex span without `min-w-0`/`break-words` (`preview-banner.tsx:19-21`); card lines `about <name>` / `from <name>` have no `break-words` (`generic-card.tsx:37`). Display names can be unbroken strings.
10. Disabled button says "Connect" (or "Follow") even when the simulated viewer is already connected (`disabled-relationship-button.tsx:8-14`). This is by design (same for every viewer, no leak), but the preview of "a connection" shows an invitation to connect. One line in the note ("Real buttons depend on the viewer") would stop owners from reading it as a bug. Disabled `Button` is `opacity-50`, exempt from contrast rules, and the note is 7:1.
11. Section headings are `text-xl` (`section-list.tsx:24`) while the profile's own "What I do" is `text-lg` (`profile-header.tsx:38`), so preview sections outrank the profile content. Use `text-lg`.
12. `viewer-picker.tsx:30` uses `outline-none` on the focusable form (`tabIndex=-1`). After "Change viewer" focus lands on the form with no visible ring. Not tabbable, so low; add `focus-visible:ring` or move focus to the legend.
13. `ProfileHeader` stats row has no `flex-wrap` (`profile-header.tsx:44`), same as spec 02 item 16; Swahili "Wafuasi" and "Miunganisho" fit at 360 px.
14. Swahili card type and section heading are the same text, "Uthibitisho uliopokelewa", on one screen (`sw.ts` viewAs.type.received and viewAs.section.received). Shorten the card type to "Uthibitisho".
15. Banner prefix and name are concatenated (`banner.ts`), so word order is fixed across languages. Fine for en and sw; note for later languages.
16. Gallery rows show a caption only, no thumbnail (`excerpt.ts`, by design for privacy). A preview of a gallery is a text line; say so in the spec if intended.

## Verified OK
Live (24 screenshots):
- `/amina` and `/kahawacorner` at 360 and 1440, light and dark, en and sw: no horizontal overflow (`scrollWidth` equals viewport width in all 24 captures), no interactive element under 44 px high, language and theme switchers included.
- Extraction of `ProfileHeader` changed nothing visible: avatar, name, handle, category and location, bio, tags and stats sit in the same order and gaps, and the CTA is below the stats as before. Swahili strings ("Ninachofanya", "Wafuasi", "Miunganisho", "Ingia ili kuunganisha") display with no truncation.
- `/view-as?viewer=<uuid>` signed out redirects to `/sign-in?next=%2Fview-as%3Fviewer%3D...` and shows the normal sign in screen with the logo, 360 and 1440, light, dark.
- Avatar initials are black on all dot colours (fixed after review 02), readable in both modes.

From code:
- Every view-as string is in both `en.ts` and `sw.ts` (same keys, `t()` only; no hard coded copy). Picker selects are 16 px so iOS does not zoom them, 44 px high, with `border-input`. Banner buttons are 44 px (`min-h-11`, `Button`). Focus rings exist on the picker controls and the banner link. No stray hex colours in the view-as files. Banner is a labelled region with an eye icon, so state is not colour only; `aria-describedby` ties the disabled button to its note.

## Resolution
- High 1 fixed in `preview-banner.tsx` (`dark:text-link-on-dark`). The same pattern in `(app)/layout.tsx:56` and `home/page.tsx:16` belongs to earlier specs and is left for Dominic to schedule.
- Medium and Low findings (2 to 16) are not fixed here; they are listed for the pull request notes.

## Top three changes
1. Use `dark:text-link-on-dark` on the banner link (and the two other places), item 1.
2. Shrink the sticky banner to one line and fix the anchor offset, item 2, with matching width and CTA width so the preview looks like the real page (item 3).
3. Style messages, cards and empty states with the existing tokens (items 4, 5, 6) and swap the hand made submit for `Button` (item 7).

## Follow-up needed
Once a demo sign in exists, capture the picker (with and without circles), each viewer kind, the error and not-eligible states and the loading state at 360 and 1440 in both modes, and measure the banner height (item 2) and the select overflow with a long option name. Retake the signed out set from `next start` for the PR to remove the dev indicator.

## Re-run after fix (task 15.4)
Scoped to commit 06542c1 (`dark:text-link-on-dark` on the banner "Change viewer" link). `--color-link-on-dark` is `#609AF8`; on the dark banner background (`surface-subtle` `#2A2724`, about 95% over `#151413`) the contrast is about 5.3 to 5.4:1, above 4.5:1 (it was about 2.5:1). Checked from code and calculation, not live (the banner needs a signed in session). High 1 is resolved. No open Critical or High. Medium and Low findings 2 to 16 are unchanged.
