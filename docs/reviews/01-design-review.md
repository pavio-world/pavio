# Design review: Spec 01 app foundation (signed-out screens)

Reviewer: design-reviewer. Build: production, http://localhost:3210. Nothing was fixed or committed.

## Summary

The signed-out screens are calm, on-palette and stable. Across 48 combinations (6 pages x 360/1440 px x light/dark x English/Swahili) there was no horizontal overflow, no clipped text, no text below 4.5:1 contrast (computed on every text node), and every button and input is 44 px or taller. Headings use Bricolage Grotesque and body text uses Inter. The logo swaps between its light and dark files and keeps its blue and terracotta in both modes.

The weak points are polish, not breakage. The logo file has the English tagline baked in, so it clashes with the Swahili tagline and repeats the English one on the landing page. The language and theme switchers take two rows and a lot of weight on a phone. The 404 page has no logo or switchers. The legal pages show a placeholder operator name and use hard coded hex colours.

**Gap:** `/onboarding` and `/home` need a login and could not be opened. They were not reviewed visually. Code only is covered in the last section.

Method: Playwright (Chromium) with the `pavio_lang` and `pavio_theme` cookies, which is what the switchers write. Contrast was computed from the rendered colours. Focus was checked by tabbing.

## Findings

### Critical
None.

### High
1. **The logo's built in English tagline clashes with the page language.** `public/brand/pavio-*-primary.svg` contains "Your place in the world." On the Swahili landing page this sits directly above "Nafasi yako duniani." On the English landing page the same sentence appears twice, in the logo and in the h1 (see `landing-1440-dark-en.png`). A judge switching to Swahili sees the English line immediately, which undercuts the "whole interface in Swahili" demo moment. Fix: use the `wordmark` or `icon` variant (or a no-tagline logo) next to the translated h1. `src/app/(public)/page.tsx`, `src/app/(public)/sign-in/page.tsx`, `src/components/logo.tsx`.
2. **Legal pages show an unfinished placeholder.** `/terms` and `/privacy` show "Mwendeshaji: [Jina na anwani ya mwendeshaji zitathibitishwa kabla ya uzinduzi]" (and the English equivalent) under a "draft" banner. It is honest, but it must be replaced before public launch. `src/features/legal/legal-page.tsx` (operator line).

### Medium
1. **Switchers dominate the 360 px layout.** Five pill buttons wrap into two rows at the top of every public page, and the sign-in page then needs scrolling (868 px tall in a 740 px viewport). They carry the same visual weight as the primary action (a filled blue "selected" pill). Fix: a single row, a smaller secondary style for the selected state (for example `surface-subtle` with a border), or a compact menu. `src/app/(public)/layout.tsx`, `language-switcher.tsx`, `theme-toggle.tsx`.
2. **Hard coded colours on the legal notice.** `bg-[#FBF1DC] text-[#85550E]` is the warning token pair, but it is not a token and does not change in dark mode, so it shows as a bright cream box on the dark page (`privacy-360-dark-sw.png`). Contrast passes. Fix: add warning tokens with a dark variant. `legal-page.tsx` line ~18. Also `--destructive: #e57373` and `--primary-foreground: #ffffff` in `globals.css` are outside the design system tables.
3. **Sign-in logo is left aligned and full width.** On the landing page the logo is 256 px and centred. On sign-in it fills the whole column (328 px at 360, 352 px at 1440) and is left aligned, so the two screens feel unrelated (`sign-in-1440-light-en.png`). At 1440 px the form sits at the top of a large empty canvas. Fix: size and centre the logo like the landing page, and vertically centre the form on desktop.
4. **404 page has no brand.** No logo, no switchers, only heading, text and a button (`404-360-light-sw.png`). A visitor who lands on a bad link sees an unbranded screen and cannot change language. It also sits outside `(public)/layout.tsx`. Fix: add the logo (and optionally the switchers) to `not-found.tsx`.
5. **Focus ring is faint.** The Button and Input classes use `focus-visible:ring-ring/50` (blue at 50% opacity, 3 px) plus a full blue border. On cream, the 50% ring is probably below 3:1 (not measured exactly); the border change is what carries the focus state, and on the outline buttons the border is a thin 1 px. Fix: use a solid `ring-ring` (brand blue) with a 2 px offset. See `sign-in-focus-email-360-light-en.png` and `...-dark-en.png`.
6. **Every page has the title "Pavio".** `/sign-in`, `/terms`, `/privacy`, `/offline` and the 404 share one title, which hurts browser tabs, history and screen reader orientation. Fix: per-page `metadata.title`.

### Low
1. **Mailto link is a small target.** `support@pavio.world` on the legal pages is 162 x 20 px, below the 44 px target (WCAG 2.5.8 allows inline links, but the design system asks for 44 px). Add padding or place it on its own line with `py-3`.
2. **Offline page** shows English and Swahili stacked with identical styling and no logo. It works, but nothing says which block is which and it looks unbranded. Add a logo or a divider.
3. **Hover and press states** on the pills are minimal (only the default shadcn tint). Fine for now; candidates for `emil-design-eng` polish.
4. **Legal pages are plain text on desktop** (a 672 px column at the top of a 1440 px canvas). Readable, but a card or more top spacing would feel finished.
5. **Landing page is sparse.** Logo, tagline, one button. Intentional for the foundation spec, but it is the first thing a judge sees.
6. **Dongle** is not used as live text (the wordmark is inside the SVG). Compliant.

## Per-page notes

### Landing `/`

Centred logo, h1 tagline and one pill button. Tagline duplicated by the logo (High 1). Blue is about 3% of the screen, terracotta only in the dot. No overflow in any combination. Swahili 'Ingia' fits on one line.

![landing 360 light en](01-design/landing-360-light-en.png)
![landing 360 light sw](01-design/landing-360-light-sw.png)
![landing 360 dark en](01-design/landing-360-dark-en.png)
![landing 360 dark sw](01-design/landing-360-dark-sw.png)
![landing 1440 light en](01-design/landing-1440-light-en.png)
![landing 1440 light sw](01-design/landing-1440-light-sw.png)
![landing 1440 dark en](01-design/landing-1440-dark-en.png)
![landing 1440 dark sw](01-design/landing-1440-dark-sw.png)

### Sign in `/sign-in`

Form is clear: label, 44 px input, blue primary, outline Google button. Input border `#8A8175` is visible in light mode and `#6E685F` in dark (3:1 or better). Swahili 'Nitumie kiungo cha kuingia' fits in one line at 360 px. No error or loading states were triggered (no email was submitted). See Medium 1 and 3.

![sign-in 360 light en](01-design/sign-in-360-light-en.png)
![sign-in 360 light sw](01-design/sign-in-360-light-sw.png)
![sign-in 360 dark en](01-design/sign-in-360-dark-en.png)
![sign-in 360 dark sw](01-design/sign-in-360-dark-sw.png)
![sign-in 1440 light en](01-design/sign-in-1440-light-en.png)
![sign-in 1440 light sw](01-design/sign-in-1440-light-sw.png)
![sign-in 1440 dark en](01-design/sign-in-1440-dark-en.png)
![sign-in 1440 dark sw](01-design/sign-in-1440-dark-sw.png)

### Terms `/terms`

Draft banner, h1 in Bricolage, sections in a 672 px column. Swahili text wraps cleanly. See High 2, Medium 2, Low 1.

![terms 360 light en](01-design/terms-360-light-en.png)
![terms 360 light sw](01-design/terms-360-light-sw.png)
![terms 360 dark en](01-design/terms-360-dark-en.png)
![terms 360 dark sw](01-design/terms-360-dark-sw.png)
![terms 1440 light en](01-design/terms-1440-light-en.png)
![terms 1440 light sw](01-design/terms-1440-light-sw.png)
![terms 1440 dark en](01-design/terms-1440-dark-en.png)
![terms 1440 dark sw](01-design/terms-1440-dark-sw.png)

### Privacy `/privacy`

Same layout as Terms. Longest Swahili strings wrap without overflow. See High 2, Medium 2.

![privacy 360 light en](01-design/privacy-360-light-en.png)
![privacy 360 light sw](01-design/privacy-360-light-sw.png)
![privacy 360 dark en](01-design/privacy-360-dark-en.png)
![privacy 360 dark sw](01-design/privacy-360-dark-sw.png)
![privacy 1440 light en](01-design/privacy-1440-light-en.png)
![privacy 1440 light sw](01-design/privacy-1440-light-sw.png)
![privacy 1440 dark en](01-design/privacy-1440-dark-en.png)
![privacy 1440 dark sw](01-design/privacy-1440-dark-sw.png)

### Offline `/offline`

Both languages shown at once by design. Switchers appear above although the page is precached once. See Low 2.

![offline 360 light en](01-design/offline-360-light-en.png)
![offline 360 light sw](01-design/offline-360-light-sw.png)
![offline 360 dark en](01-design/offline-360-dark-en.png)
![offline 360 dark sw](01-design/offline-360-dark-sw.png)
![offline 1440 light en](01-design/offline-1440-light-en.png)
![offline 1440 light sw](01-design/offline-1440-light-sw.png)
![offline 1440 dark en](01-design/offline-1440-dark-en.png)
![offline 1440 dark sw](01-design/offline-1440-dark-sw.png)

### 404 `/no-such-page`

Correct 404 status. Heading, one line of text and a 'back home' button. See Medium 4.

![404 360 light en](01-design/404-360-light-en.png)
![404 360 light sw](01-design/404-360-light-sw.png)
![404 360 dark en](01-design/404-360-dark-en.png)
![404 360 dark sw](01-design/404-360-dark-sw.png)
![404 1440 light en](01-design/404-1440-light-en.png)
![404 1440 light sw](01-design/404-1440-light-sw.png)
![404 1440 dark en](01-design/404-1440-dark-en.png)
![404 1440 dark sw](01-design/404-1440-dark-sw.png)

Focus screenshots: ![focus light](01-design/sign-in-focus-email-360-light-en.png) ![focus dark](01-design/sign-in-focus-email-360-dark-en.png)

## Signed-in screens (code review only)

`src/app/(app)/home/page.tsx`, `src/app/(app)/onboarding/page.tsx`, `src/features/onboarding/onboarding-form.tsx` and `src/components/profile-switcher.tsx` were not rendered. Review them in a browser with a demo account once a login is available (seed accounts via `npm run seed`). Check there: the dot colour picker (palette from design-system.md, contrast of each dot on canvas), the profile switcher touch targets, the Swahili length of onboarding labels, and error and loading states of the form.

## Top three changes for polish

1. Remove the English tagline from the logo on pages that show a translated tagline (High 1).
2. Make the language and theme switchers one quiet row and centre the sign-in layout (Medium 1 and 3).
3. Brand the 404 and offline pages and give each page its own title (Medium 4 and 6, Low 2).

## Re-review (High 1 and High 2)

Scope: `/`, `/terms`, `/privacy` at 360 and 1440 px, light and dark, English and Swahili (24 combinations). Production build served on port 3230 (`next dev` could not start because another dev server already holds this project on port 3000). The 24 screenshots in `01-design/` were overwritten with the new renders (`landing-*`, `terms-*`, `privacy-*`).

**High 1, landing tagline duplicated: fixed.** The landing page renders `pavio-{light,dark}-secondary.svg` (no tagline text in the file) above the translated h1. In all 8 landing combinations the tagline appears once ("Your place in the world." or "Nafasi yako duniani."), the logo matches the theme, and nothing overflows. `/sign-in` was out of scope and was not re-checked.

**High 2, legal operator placeholder: fixed.** All 16 legal combinations show "Azan AI Limited, P.O. Box 19601 00100, Nairobi, Kenya" and `support@pavio.world`. The draft banner remains, as intended. There is no horizontal overflow, and the Swahili text wraps cleanly at 360 px.

**New Critical or High:** none.

Still open from the first review (unchanged, not new): Medium 2 (the draft banner is a bright cream box in dark mode) and Low 1 (the mailto link is a small target).
