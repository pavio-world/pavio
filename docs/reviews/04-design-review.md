# Spec 04 design review (search screens live from `next start` on :3200, signed in link from code)

Screenshots: `docs/reviews/04-design/` (`<screen>-<360|1440>-<light|dark>-<en|sw>.png`, 48 files, full page). Screens: `empty` (/search), `coffee` (q=coffee, page 1, 20 results), `coffee2` (page 2, 2 results, 22 matches in all), `none` (q=zzzxq), `short` (q=a), `cafe` (q=cafe, business cards). English and Swahili, light and dark, 360 and 1440. Language and theme were set with the `pavio_lang` and `pavio_theme` cookies. No dev indicator is present.

## Not reviewed live
- **Signed in "Back to home" link** (`src/features/search/back-home-link.tsx`). No sign in exists and I did not mint a session or use the secret key. Reviewed from code and `back-home-link.test.ts` only. From code: `min-h-11` (44 px), `text-sm underline`, default text colour (not blue, so the `link-on-dark` rule does not apply), no focus style of its own (browser default, see Medium 2), no hover state.
- **Error state** (`role="alert"` + retry link, `page.tsx:32-38`) cannot be forced from the browser; read from code only.
- **Person results.** The demo data returns only businesses for coffee and cafe, so person cards were not seen. They use the same `ResultCard` (type label "Person" via `typeKey`), so layout findings apply equally.

## Findings

No Critical findings. No High findings.

**Medium**
1. **Pager and suggestion chips use the thin hairline border.** `border-border` is `#DDD5C7` on `#FAF7F2`, about 1.4:1 (dark `#38342F` on `#151413`, about 1.3:1). The chips and Previous/Next are the page's only controls besides the form, and the label is the only thing that marks them as buttons. Fix: `border-input` (`#8A8175`, 3.4:1) for the pill borders in `pager.tsx:5`, `suggestions-row.tsx:15` and `page.tsx:28`. This is the same hairline issue raised in spec 02 and 03.
2. **Focus rings on the chips, pager and retry links are the browser default, not brand blue.** Measured by tabbing: chips and Previous have `outline: auto` in Chrome blue `rgb(0,95,204)`, while the input, selects and Search button get the shadcn 3 px `ring-ring/50` ring. design-system.md asks for brand blue rings. Fix: add `focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50` (or reuse `Button variant="outline"` with `rounded-pill`, which also gives hover and pressed states). Same for `back-home-link.tsx:6`.
3. **No hover or pressed state on the chips, Previous/Next and result cards.** They are static pills. On the card there is only a focus ring (`result-card.tsx:10`). Fix: `hover:bg-muted` on chips and pager, `hover:bg-muted/40` or a border change on the card. Using `Button` fixes the chips.
4. **Inputs and selects are 6 px radius** (`rounded-md` in `ui/input.tsx:10`, native selects measured 6 px) beside 12 px cards and pill buttons. The search form is the first thing on the page, so the mix is visible next to the full pill Search button. Fix: `rounded-card` on the Input and the two selects in `search-form.tsx` (or change the shared Input once).
5. **Business results are hard to tell apart from people.** The only difference is the word "Business" after the handle in the same grey text (`result-card.tsx:17`). All demo businesses show the default terracotta dot and initials, so a list of 20 looks uniform. Fix: render the type as a small pill (`rounded-pill bg-muted text-xs`) or put "Business" on its own line; keep it calm, no colour.
6. **Result count line reads like a debug string.** "Results on this page: 20. Page 1" (`page.tsx:56-58`, Swahili "Matokeo kwenye ukurasa huu: 2. Ukurasa 2") joins two facts with a full stop and is secondary text with the same weight as the card meta. By design there is no total (decision 015), so say only "Page 1" or "Showing 20 results, page 1" as one translated string with placeholders, so Swahili word order can differ.

**Low**
7. **Name link is 19 px high** (all `h3 a` in the cards). It is not a problem in practice: the `::after` layer covers the card (measured 328 x 170 px at 360), so the tap target is the whole card. Keep this in mind if anyone adds a second link inside a card; it would sit under the overlay.
8. **Heading hierarchy is weak.** `h1` "Search" is `text-2xl` regular weight, the results `h2` is `text-xl` (`page.tsx:55`, `:68`), card names `text-base semibold`. The h1 barely outranks the h2 and card titles on a phone. Fix: `font-semibold` or `text-3xl` on the h1, `text-lg` on the h2.
9. **The language and theme switchers take two rows at 360 px** (about 110 px) before the "Search" heading, pushing the form down. It comes from the shared layout, not this spec. On the empty state it leaves the screen about 40% blank at the bottom, which is fine for a calm directory, but the first thing a judge sees is toggles, not the search box.
10. **Empty and no results states are plain text.** `none` (`page.tsx:42-44`) shows a title and a hint; nothing offers a way out. Fix: show the same suggestion chips under "No one found". The short hint (`page.tsx:31`) is one grey line, fine, but add `role="status"` so it is announced.
11. **Tags are 12 px (`text-xs`)** on `bg-muted` (`result-card.tsx:24`). Contrast is fine (about 14:1 light, 12:1 dark), but small on low density phones. Acceptable; raise to `text-[13px]` if you want more comfort.
12. **Pager alignment.** On page 1 only "Next" shows, right aligned; on page 2 only "Previous", left aligned (`pager.tsx:12-14`). Correct, and the spacer keeps them apart, but the lone right-aligned Next at the bottom of 20 cards is easy to miss. A "Page N" label between them would anchor it.
13. **Page 1 is about 4300 px tall at 360 px** (20 cards of about 170 px with a 3-line repeated bio). No loading skeleton exists for `/search` (no `loading.tsx`): a submit is a full GET navigation, so the form disappears and returns. Fix: a `loading.tsx` with the form and three grey cards.

## Verified OK
Live, all 48 captures:
- **No horizontal overflow** (`scrollWidth` equals viewport width) on every screen, mode, language and width, including Swahili ("Matokeo ya", "Hakuna aliyepatikana", "Iliyotangulia"), and the long unbroken demo handles `@coffee_stall_NN`.
- **Touch targets:** Search button, input, both selects, suggestion chips, Previous/Next and the language and theme pills are all at least 44 px high. The only elements under 44 px are the card name links, covered by the stretched card link (Low 7).
- **Contrast:** body text `#1C1A17` on `#FAF7F2` and `#F4EFE6` on `#151413`; secondary text `#57524A` (7.9:1 on white) and `#B5AEA4` (about 8:1 on `#1F1D1B`); white on brand blue Search button about 6:1. Initials in avatars are readable on all dot colours seen (terracotta, lagoon, dark mode variants).
- **`link-on-dark`:** the search page contains no small blue text links. The only link colour in the DOM is the text token in both modes (`rgb(28,26,23)` and `rgb(244,239,230)`), so the dark mode blue-text rule has nothing to violate here.
- **Rounded tokens:** cards measure 12 px (`rounded-xl` resolves to the `--radius` 12 px), chips, pager and tags are full pills, Search is a pill.
- **Colour use:** calm neutrals, blue only on the Search button and the active language and theme pills, terracotta only in avatar dots. Cards use `bg-card` (`#FFFFFF` / `#1F1D1B`) with the `border` token; no stray hex values in `src/features/search/*` or `page.tsx`.
- **Type:** headings render in Bricolage Grotesque (h1 24 px, h2 20 px), body in Inter, Dongle not used as text.
- **Card focus:** tabbing to a name shows a 2 px brand blue ring around the whole card (`has-[a:focus-visible]:ring-2`).
- **Long text:** `break-words` and `min-w-0` on name, handle, meta, tags and bio; the two real businesses with the longest bios wrap cleanly at 360 px.
- **Empty and hint states:** suggestion chips render in en and sw, dark and light; "Type at least 2 characters to search." sits under the form in `short`; "No one found" and "Check the spelling..." (Swahili "Hakuna aliyepatikana") render in `none`.
- **Pager:** page 1 shows Next only, page 2 shows Previous only with 22 matches (2 cards), as specified; no total is shown (decision 015).
- **Interface text** is through `t()` (en and sw both checked). Result text, handles, bios and tags are user data.
- **Form:** inputs are 16 px (no iOS zoom), 44 px high, `border-input` (3.4:1 light, 3.0:1 dark).

## Counts
Critical: 0. High: 0. Medium: 6. Low: 7.

## Top three changes
1. Make the chips and pager real buttons: `border-input`, brand blue focus ring, hover state (Medium 1, 2, 3), one edit if `Button variant="outline"` is reused in `pager.tsx`, `suggestions-row.tsx` and `page.tsx:28`.
2. Mark business results with a visible type pill and tidy the count line (Medium 5, 6).
3. Give the form controls the 12 px radius or the pill shape (Medium 4) and add a `loading.tsx` skeleton (Low 13).
