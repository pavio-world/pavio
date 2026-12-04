---
inclusion: fileMatch
fileMatchPattern: ["src/components/**", "src/features/**/*.tsx", "src/app/**/*.tsx", "**/*.css", "tailwind.config.*"]
---

# Pavio: design system

Dominic's mockups and walkthrough (4 December 2026) are the source of truth. Where this file or an older prompt disagrees with them, they win.

## Feel

Atmospheric, expressive, personal. Frosted glass over a Nairobi sunset. A page of your own, not a feed. Never use a plain white navigation bar or a generic social media layout.

## Colours

`brand-blue` `#2850F0` (primary actions, active states) and `brand-terracotta` `#C8553D` (the dot) come from the logo and never change. The page is soft lavender (`canvas`), text is deep indigo, surfaces are white, with indigo equivalents in dark mode. Tokens live in `src/app/globals.css`.

## Glass

- `glass`: frosted light panel for content cards and the mobile bottom bar.
- `glass-night`: frosted indigo panel with white text, over imagery (identity cards, desktop navigation).
- Cards are rounded, have a luminous border and soft shadow, and never touch each other.

## Backgrounds and the arch

Pavio's background fills the whole screen and stays put on every page: landing, sign in, onboarding, home, search and the rest. **Only profile pages** (and View as) fade it into the canvas (white, or dark in dark mode) where the cards begin. Mark such a page with `data-profile` on its `main`.

`src/components/scene.tsx` is Pavio's own background (the skyline plus the arch shaped like the logo: left leg to the bottom, right leg fading midway). The arch appears on **every background Pavio provides**, except inside person cards and on the sign in screen (Dominic's designs have none), and **never** on a picture a person or page chose.

## Type

- **Dongle** (bold): headings. It draws small, so size headings up. The logo comes from the logo files, never live text.
- **Outfit**: body and interface.

## Components

- Person card (search and discover): an outer rounded card with a soft violet glow, filled by the skyline (`card-skyline.webp`, no arch), two across on wide screens; inside it a separate frosted panel over the lower part with a rounded square photo, name in Dongle, what they do, location, beside the name a rosette icon and the vouch count (tapping it shows "Vouched for by N people"), a green dot on the photo only when the person is really online (no presence data exists yet), a three dot menu without a box, and equal width Connect (filled lavender) and Message (outlined) buttons. No connection count, no "Online" text. Each card stands on its own on the page background: never wrap the grid of results in a panel. Exact sizes and glass come from Dominic's ProfileCard.tsx, ported to `src/features/search/result-card.css`. No verified tick: the vouch mark takes that place.
- Profile: identity card over the cover. On phones: Update, then tabs (About, Gallery, Vouches, Blog). From `lg` up: no tabs; About, then Gallery over Vouches, then Blog, in three columns.
- Navigation: on desktop each item floats on its own over the picture (never a bar or strip around them), with a soft white pill on the current item (never a solid blue block); on phones the logo and a notifications bell only at the top, and a glass bottom bar: Home, Search, Messages (chat bubble), Discover, Me. Me opens your own profile; on phones the account links (switch page, connections, circles, vouches, gallery, write, language, theme, sign out) sit under More there. The current bottom icon is solid and the others softer, with no background behind it.
- Landing page: `src/features/landing/` is the reference design. Desktop is a 1672 by 941 composition scaled to the screen.
- Home: greeting, your connections with stories, updates from your connections, listening, what's happening, important moments. No feed.

## Words

- Say "your connections" or "your network". Never call them a circle (circles are a separate feature).
- Say "Listening", not "Listen In".

## Not shown until they work

Verification tick, online dot, Contact, mutual connections, "vouched for by" avatars, profile song, playlist, Listening, events, important moments. Never fake them with placeholder data on real pages. Message is shown disabled and marked as coming later.

## Accessibility

Body text meets WCAG AA (4.5:1), interactive elements 3:1, visible focus rings, touch targets at least 44px, every string from `t()`. No inline `style` attributes (the CSP blocks them).

## Dot palette

Light / dark: terracotta `#C8553D` / `#D17461` (default), cherry `#B3263B` / `#E0566A`, mustard `#93751A` / `#AD8A1F`, jade `#348965` / `#3C9F76`, lagoon `#208497` / `#259AB1`, violet `#9662BC` / `#A77BC6`. Never offer orange (political association in Kenya) or a blue close to the brand blue.

## Story text backgrounds

Fixed pairs of background and text, same in both themes: paper `#FAF7F2` `#1C1A17`, ink `#151413` `#F4EFE6`, dawn `#FBF1DC` `#85550E`, dusk `#2850F0` `#FFFFFF`, moss `#E5F2EA` `#1D633E`, clay `#A83F2B` `#FFFFFF`.
