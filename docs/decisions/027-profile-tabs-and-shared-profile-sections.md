# 027: Profile tabs and shared `ProfileSections`
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 10, 11, 12)
## Context
The profile page showed only `top8` and `received`. The View as preview rendered its own section list. Decision 019 made `SectionList` the one shared list. Adding Update, Gallery and Blog sections to two pages invites drift between the page and the preview.
## Decision
1. **Four tabs:** About, Gallery, Vouches, Blog, chosen by `?tab=`. `parseTab` returns `about` for any unknown value. `?all=1` shows more photos on the Gallery tab (6 by default, 60 with `all`). Business pages use the same four tabs.
2. **One component, `ProfileSections`**, in `features/profiles`. It renders the Update card, the tab nav, the tab panel and the stories group. The profile page and the preview both import it, and no other file builds a section list. The page's `tabHref` is `/<handle>?tab=...`; the preview's keeps the `viewer` parameter.
3. **Tabs are plain links** (`<Link prefetch={false}>`, `aria-current="page"`, `min-h-11`), so they need no client JavaScript.
4. **`groupRows` gains `writing`, `gallery`, `status`.** It stays one pass that drops, changes and reorders nothing. `RENDERERS` gains `PostCard`, `PhotoTile`, `UpdateCard`, each pure, fed by a view model with an allow list of `details` keys.
5. **`ProfileHeader` loses the bio and tags**, which move to `AboutPanel`.
6. **An empty tab shows one neutral line** for every viewer, so an empty tab never reveals that hidden rows exist. Only the owner sees an add prompt.
7. **The Update card shows time left or "Expired" only to the owner**, recognised by `audience !== null` in the row (the Database returns `audience` only to the owner).
8. **Out of scope mockup parts** (verified tick, online dot, contact and message buttons, mutual connection avatars, listening card, cover banner, five item bottom bar) are recorded in `docs/future-features.md`.
## Consequences
- The page and the preview cannot show different sections for the same rows.
- `SectionList` and the registry must stay free of reads, writes and `fetch`, because the view as silence test scans them.
- A new tab or section is one change in `tabs.ts` and `ProfileSections`.
- The shell navigation moves Gallery, Write, Edit and Notifications into a native `<details>` "More" menu to keep the header at two rows on a 360 px phone.
