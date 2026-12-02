# Design review: Spec 05 (vouches and Top 8)

Reviewer: design-reviewer agent. No application code was changed.
Date of run: against `next dev` on http://localhost:3000 (it did not answer for the first few minutes, then did; 3100 was never needed and my extra server was stopped).

## What was reviewed live and what was reviewed from code

| Screen | How |
|---|---|
| Top 8, Trusted partners and Endorsements on `/amina`, `/kahawacorner`, `/brian`, `/zawadi`, `/shambafresh` (signed out) | Live. 360 and 1440 px, light and dark, English and Swahili (16 screenshots) |
| Stranger empty state (`/njoki`, `/otieno`, `/wanjiru`, `/pwaniroasters`) | Live. 360 px, light and dark |
| `/vouches/new?to=<handle>`, `/vouches`, `/view-as` | **Not reachable.** Each returns 307 to `/sign-in?next=...`. Reviewed from `vouch-form.tsx`, `written-list.tsx`, `received-list.tsx`, `owner-prompt.tsx`, `section-list.tsx`, `(app)/vouches/**`, `(app)/view-as/page.tsx`, plus contrast computed from the token hex values |
| Owner empty state (prompt in the Top 8 slot) | Code only (`owner-prompt.tsx`) |

Anything below marked *(code)* was not seen rendered. Focus rings were not verified live (my keyboard-focus screenshot did not land on a control).

Screenshots: `docs/reviews/05-design/profile-<handle>-<360|1440>-<light|dark>-<en|sw>.png`, `profile-njoki-stranger-empty-360-<theme>-en.png`, `focus-sign-in-to-vouch-360-<theme>-en.png` (does not show a focus ring; ignore).

## Measured results (live pages)

- No horizontal scroll: `scrollWidth == clientWidth` on all 16 profile combinations at 360 and 1440 px.
- No link, button, summary, input or select shorter than 44 px on the public profile (including "Sign in to vouch").
- English and Swahili both fit at 360 px. Swahili heading "Uthibitisho uliopokelewa" and "Washirika wanaoaminika" fit on one line.
- Dark mode: neutrals follow the tokens, the vouch button is a legible outline pill, and card borders are visible.
- Initials avatars: black on all dots (white on light cherry) gives at least 4.7:1 for every palette colour in both modes. Passes.
- A signed out stranger sees no Top 8 or Endorsements block when the profile has none (`/njoki`). This is quiet and fits "silent by default". No empty-state copy is needed.
- The grey square at the bottom-left of every screenshot is the Next.js dev indicator. Confirm it is absent in a production build.

## Findings

### Critical
None.

### High

**H1. Blue text links fail contrast in dark mode (code, computed).**
`text-brand-blue` (#2850F0) on dark surface (#1F1D1B) is 2.8:1 and on dark canvas 3.06:1. Small text needs 4.5:1, and the design system names `link-on-dark` (#609AF8, 5.98:1) for this. Nothing in these files uses it.
- `src/features/vouches/written-list.tsx`: subject name link (`font-medium text-brand-blue underline`) and the "Edit" link.
- `src/features/vouches/received-list.tsx`: author name link.
- `src/app/(app)/vouches/page.tsx`: "Connections" link in the written empty state.
- `src/features/vouches/vouch-form.tsx`: "Create a circle" (`text-primary`).
- `src/features/vouches/owner-prompt.tsx`: the owner's Top 8 prompt link (`text-primary`). This is the only call to action in the owner empty state, so it is the most visible case.
- `src/features/view-as/section-list.tsx`: "Show all" summary (`text-primary`, no underline, so it looks like plain text in light mode as well).
Fix: add `dark:text-link-on-dark` (or one shared link class), and underline "Show all".

### Medium

**M1. Error alerts use hard-coded hex, and glare in dark mode (code).**
`bg-[#FBE8E8] text-[#9E2626]` appears in `written-list.tsx`, `received-list.tsx` and twice in `(app)/vouches/page.tsx`. The design system forbids stray hex values, and the light pink tint becomes a bright block on the near-black canvas. Use `bg-error-tint`/`text-error` tokens (or `text-destructive`) with a dark-mode tint.

**M2. Brand-blue focus outline is below 3:1 on dark surfaces (code, computed).**
The pill buttons in the written and received lists, the tab links and the card links use `focus-visible:outline-2 outline-brand-blue` with no offset. Brand blue on dark surface is 2.8:1, so the ring is under the 3:1 rule for interface elements. Add `outline-offset-2` against the canvas, or use `dark:outline-link-on-dark`. The shadcn `Button` uses a `ring/50` instead, so the two styles also differ from each other.

**M3. Vouch form fields have no designed focus state (code).**
The `textarea`, radios, checkboxes and the replace `<select>` rely on the browser default outline. Add the same brand-blue ring as `Button`, and `accent-brand-blue` on the radios and checkboxes so they match the palette. Files: `vouch-form.tsx`, `written-list.tsx` (select).

**M4. Over-limit counter signals by colour only, and errors are not linked to the field (code).**
In `vouch-form.tsx` the "{n} of 500" line changes colour only when over 500. There is no `aria-invalid` or `aria-describedby` on the textarea, and the counter is not a live region, so a screen reader user gets no warning before submit. Add the word "too long" or an icon, and link the counter and error to the textarea.

**M5. No spoken or visible confirmation after Feature, Move, Remove, Hide (code).**
`written-list.tsx` and `received-list.tsx` render an empty `<p role="status" class="sr-only">` that never receives text, and the list re-renders from the server. The user gets no confirmation, and focus can be lost when the moved row changes place. Put a short message in the status region and restore focus to the moved row's control.

**M6. Dates are shown as raw ISO text (code).**
`r.createdAt.slice(0, 10)` in both lists shows `2026-11-02` in English and Swahili. Format with `Intl.DateTimeFormat(lang)`.

### Low

**L1. Tabs have no slack at 360 px in English (live measure).**
"Vouches I wrote" and "Vouches about me" fill the 328 px row exactly (right edge 344 of 344) in a non-wrapping flex. Any larger font setting or a longer translation will push the second pill out. Add `flex-wrap` to the nav in `(app)/vouches/page.tsx`. Swahili fits with room.

**L2. Whole-card links have no hover or focus-within treatment (live, code).**
In `top8-card.tsx` and `endorsement-card.tsx` the link is stretched over the card, but only the name shows the outline when focused. Add `focus-within:ring` and a hover tint on the `article` so it reads as one target.

**L3. Name row is loose (live).**
The 44 px name link (`min-h-11`) leaves about 34 px between name and text in the Top 8 and Endorsement cards, which looks airy next to the 40 px avatar. Keep the touch target but pull the text up (`-mt-2`) or make the card the target (see L2) and drop `min-h-11` on the name.

**L4. "Top 8" stays in English in Swahili headings (live).**
Intentional product term, and used the same way everywhere, but the Swahili page then mixes "Top 8" with "Uthibitisho uliopokelewa". Confirm with the Swahili reviewer.

**L5. Inline text links below 44 px (code).**
The retry link in the error alerts and the "Connections" link in the written empty state are inline text links. Acceptable under WCAG 2.5.8 but under the design rule. Make the retry a pill button.

**L6. Owner prompt spacing differs from other empty slots (code).**
`owner-prompt.tsx` has no top margin, while the `viewAs.empty` paragraph in `section-list.tsx` has `mt-2`. The prompt will sit tight against the "Top 8" heading.

**L7. Delete vouch is a plain outline button (code).**
`vouch-form.tsx` uses `variant="outline"` for a destructive action, though a confirm dialog guards it. Use destructive text colour.

**L8. Loading states are text only (code).**
`vouch.loading` ("Loading your vouches") has no skeleton. Fine for now, but it jumps when the list arrives.

## Not verifiable here (needs a signed-in session)

- Spacing and wrapping of the written list with a featured row in Swahili. Controls wrap (`flex-wrap`), so no overflow is expected, but "Badilisha kwenye Top 8 yangu" and "Ficha kwenye ukurasa wangu" are long for pill buttons at 360 px. Check first.
- The `ReplaceControl` `<details>` layout.
- The vouch form's error and "exists" states, and the delete dialog.
- The Preview (`/view-as`) Top 8, Endorsements and "Show all" rendering through `generic-card.tsx`.
- Real focus rings (see M2, M3).

## Three changes that most improve polish

1. Use `link-on-dark` for every small blue link in dark mode, and underline "Show all" (H1).
2. Replace the hard-coded pink alert with a tokenised error style that works in dark mode (M1), and give form fields and list buttons one consistent brand-blue focus ring (M2, M3).
3. Make the Top 8 and Endorsement cards one clear tap target with a hover and focus state, and tighten the name-to-text gap (L2, L3).

## Resolution

- **H1: fixed.** Small blue links now use `text-brand-blue dark:text-link-on-dark` in `written-list.tsx`, `received-list.tsx`, `(app)/vouches/page.tsx`, `vouch-form.tsx` and `owner-prompt.tsx`. The "Show all" summary in `section-list.tsx` also has an underline. Commit `fix(vouches): use link-on-dark for small links in dark mode`.
- **M1 to M6 and L1 to L8: open recommendations.** Not fixed in this task. No Critical findings were reported.

## Re-review (H1 fix, commit cb7f8ef)

**Verdict: H1 is fixed. No new Critical or High findings.**

- **Code:** all six files from the diff now use `text-brand-blue dark:text-link-on-dark` on small links, and `section-list.tsx` "Show all" is underlined. No `text-primary` link remains in `src/features/vouches`, `src/features/view-as` or `src/app/(app)/vouches`.
- **Contrast (computed):** `link-on-dark` #609AF8 on dark surface #1F1D1B is 5.98:1, on canvas #151413 is 6.55:1, on surface-subtle #2A2724 is 5.29:1. All pass 4.5:1. Light mode is unchanged (`brand-blue`).
- **Live (dark, 360 px and 1440 px):** `/amina`, `/zawadi` and `/kahawacorner` load and the `--color-link-on-dark` token (#609af8) is in the served CSS. The `dark:` utility itself was not found in the CSS loaded by these pages, because they do not use it. Signed out, these public pages render no endorsement author links or "Show all" summary (no profile exposes more than six endorsements to a stranger), so the changed links were not reachable live. They were verified from code and token values only.
- **Not checked:** signed-in screens (`/vouches`, vouch form, owner prompt) in the browser, and Swahili overflow. These are low risk because the change only swaps colour classes.
