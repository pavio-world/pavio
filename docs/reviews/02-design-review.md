# Spec 02 design review (partial: signed out only)

Screenshots: `docs/reviews/02-design/` (`<screen>-signedout-<360|1440>-<light|dark>-<en|sw>.png`, 32 files).
Not captured: every signed in state (see Blocker). Those were reviewed from code only.

## Blocker
No one click demo sign in exists (no route, button or doc; `/sign-in` is magic link and Google only; demo users `*@demo.pavio.world` have no password). Minting a session needs the secret key outside `src/lib/supabase/admin.ts`, which privacy.md forbids, so I did not. Signed in screens (Button_States connect, request_sent, respond, connected, following, own edit link; /connections, /circles, /circles/<id>, /business/new, /edit) were NOT seen in a browser.

## Findings

**High**
1. Secondary buttons have 1.36:1 borders (light) and 1.49:1 (dark). Withdraw, Decline, Remove, Unfollow use `border` (token `border`, a hairline colour), not `border-input` (3:1 required). Text-only buttons on the page look like labels. `src/features/relationships/relationship-button.tsx:15`, `request-lists.tsx:11`. Fix: `border-input`, or reuse `Button variant="outline"`.
2. Custom buttons and links have no focus ring, hover or pressed state (`relationship-button.tsx:15-16`, `request-lists.tsx:11-12`, `public-profile.tsx:29,33,73`, `request-lists.tsx:35`). Design system requires a visible brand-blue ring. Fix: use `Button` (shadcn) or add `focus-visible:ring-2 ring-ring`.
3. Avatar initials fail contrast. White on dot colours is 3.26 to 3.34:1 in dark mode (all but cherry) and 4.28 to 4.40:1 in light mode for jade, mustard, lagoon, violet, terracotta. Passes only for 64px bold; fails for the default `size-10 text-sm` use. `src/components/initials-avatar.tsx:18`. Fix: dark text on dark-mode dots, or darker dot fills for avatars.

**Medium**
4. Dark mode `--destructive: #e57373` is a stray hex, not a design-system token (semantic error is `#9E2626` on `#FBE8E8`). `src/app/globals.css:77`. Contrast is fine (5.6:1). Error messages are bare red text with no tint, icon or border, and `role="status"` on form errors (`circle-forms.tsx:40,69`) is polite, so errors may not be announced; use `role="alert"` as `business-form.tsx` does.
5. Profile page signed out has no brand: language and theme switchers sit at the top-left as raw pills, no logo or link home, and the ~16 px gap makes them compete with the name (`amina-signedout-360-light-en.png`). A judge's first screen is unbranded. Fix: put the Logo in the `(public)` layout header and move switchers to the right.
6. Profile page is plain: tags and counts have the same weight as body, no card/surface, ~half the 360 px screen is empty below the CTA, and at 1440 px the full-width CTA stretches 736 px (`amina-signedout-1440-dark-en.png`). Cap CTA width (`w-fit`, or `sm:w-auto`). At 360 px the CTA is full width; the other states (inline buttons plus "Request sent" text) will look inconsistent with it.
7. Button_State "Request sent", "Connected" and "Following" are plain `<span>` text next to an outlined button (`relationship-button.tsx:46,58,76`). Give them a status pill (success/info tint tokens) so state reads at a glance.
8. Lists in /connections and /circles: rows are `rounded-xl border bg-card` with a 1.36:1 border. In light mode the white card on `#FAF7F2` is barely distinct; the design system says 12px cards (`rounded-xl` is probably larger; check `rounded-card`, used in `confirm-dialog.tsx`, vs `rounded-xl`). `request-lists.tsx:34`, `circles/page.tsx:13`, `circles/[id]/page.tsx:53`.
9. Empty states are bare muted text with no guidance or action (`request-lists.tsx:73`, `circles/page.tsx:49`). On /circles, `circles.nothingToShare` precedes the list as a long caption; the create form is under the list, so with zero circles the form sits far from the empty message.
10. Circle detail: Rename, Label, Add member and Delete are four stacked full-width forms with the same `Button` weight. Primary-blue Save appears three times on one screen (`circle-forms.tsx:80,110,154`), breaking the 5 to 8% blue rule and making the primary action unclear. Use one section per task with headings, `variant="secondary"` for rename and add. `circles/[id]/page.tsx:44-62`.
11. Remove-member button inside the member row says only "Remove" (`circle-forms.tsx:164`); on 360 px with long names, `flex-1 span` has no `min-w-0`/`break-words` so a long name can push the button off screen (`circles/[id]/page.tsx:54`). Add `min-w-0 break-words`. Same in `request-lists.tsx:35` (link has `flex-1` but name text is not wrapped; handle uses no `break-all`).
12. Switch in `LabelForm` is a raw `<input type=checkbox role=switch className="size-5">` (`circle-forms.tsx:99`): it renders as a native checkbox, not a switch, and its blue accent is not set. Style it (`accent-[var(--ring)]` or a custom track).
13. `<select>` for add member (`circle-forms.tsx:149`) uses `border` (1.36:1), not `border-input`, unlike `Input`. Empty first `<option>` has no placeholder text.

**Low**
14. Grey square at the bottom-left on every page (e.g. `kahawacorner-signedout-360-dark-sw.png`) is the Next dev indicator, dev only. Ignore, but retake screenshots from `next start` for the PR.
15. Page `<title>` is "Pavio" on every Spec 02 screen (`connections/page.tsx:9`, etc.). Deliberate for circles (privacy), but /connections, /business/new and /edit could have real titles.
16. Swahili (360 px, dark/light): no overflow or truncation on the profile or sign-in gate. "Wafuasi" and "Miunganisho" labels fit. Stats row has no wrap (`public-profile.tsx:63` `flex gap-6`): add `flex-wrap` for longer translations.
17. Tags use `break-all`, so a long tag breaks mid-word (`public-profile.tsx:58`); `break-words` is nicer.
18. Business form: dot colour options are a custom list (`business-form.tsx:9`); check swatches are not the only way to tell them apart (need names/labels for colour-blind users).

## Verified OK (signed out)
- /amina and /kahawacorner at 360 and 1440, light and dark, en and sw: no horizontal overflow (scrollWidth 360), CTA 44px high, "Sign in to connect" blue pill, heading font Bricolage, body Inter.
- /connections, /circles, /business/new, /edit redirect to `/sign-in?next=...` with the expected sign-in screen.
- No copy hard coded in the Spec 02 components read (all via `t()`); a hex check on the Spec 02 files found none besides globals.css.

## Top three changes
1. Make secondary buttons, selects and the switch pass 3:1 and show focus rings (items 1, 2, 12, 13). Reuse shadcn `Button` everywhere.
2. Give the public profile a brand header and state pills (items 5, 7), the first thing a judge sees.
3. Restructure circle detail into clearly separated sections with one primary action (item 10), plus helpful empty states (item 9).

## Follow-up needed
Add a demo login (or tell me an approved way to sign in) and I will capture the signed in states, /circles/<id> (create then delete a circle), and the Button_States.

## Fixes

The three High findings were fixed after this review:

1. **Secondary border contrast.** The shadcn `Button` `outline` variant and the add-member `<select>` now use `border-input` (3:1). The custom buttons in `relationship-button.tsx` and `request-lists.tsx` were replaced with `Button`.
2. **Focus, hover and pressed states.** Custom buttons and the sign-in, finish-setup and edit links in `public-profile.tsx` now use `Button` (`asChild` for links). The request-list name link and the select got a `focus-visible` ring.
3. **Avatar contrast.** `initials-avatar.tsx` uses black text on every dot colour except white on light-mode cherry. All twelve light and dark pairs are at least 4.77:1 (computed), with no new tokens.

Medium and Low findings (4 to 18) are left open.

Signed-in screens were reviewed from code only. No demo sign-in exists, so they were not seen in a browser, and the fixes above were verified by typecheck, lint, unit tests and build, not by screenshots.
