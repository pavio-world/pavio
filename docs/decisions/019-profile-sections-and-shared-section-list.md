# 019: Profile page sections and the shared section list
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirements 11, 12, 13)
## Context
The public profile page now has to show the Top 8 and Endorsements, and the view as preview (Spec 03) already renders every section through one `SectionList`. Two components would drift apart, and the view as silence scan bans the word `page_items`.
## Decision
1. **One call per render.** `getPageRows` in `src/features/profiles/page-rows.ts` is the only caller of `page_items`. It lives under `profiles/` because the view as silence scan forbids the word in the preview folders. It reads nothing when the request is a prefetch.
2. **One component.** The profile page and the preview both import `SectionList` from `@/features/view-as/section-list`. The page passes `sections={["top8", "received"]}` and `showEmpty` false. The preview passes all sections and `showEmpty` true. A test checks both imports and that no other file exports `SectionList`.
3. **Props instead of two components.** `SectionList` takes `groups`, `profiles` (replacing `names`), `lang`, `sections`, `showEmpty`, and optional `headings` and `top8Prompt`.
4. **Card_Profile_Helper.** `getCardProfiles(ids)` in `src/features/profiles/card-profiles.ts` replaces `getDisplayNames`. One `.in("id", ids)` read of public fields (`id, handle, display_name, dot_colour`). A failed read returns an empty map and cards show a placeholder name. It carries a `shortcut:` comment: about 150 uuids fit in the URL, so chunk the ids beyond that.
5. **Renderers.** `RendererProps` is extended additively (`profiles`, `lang`) and `RENDERERS` gains `top8` and `received`. Rows of other kinds still use the Generic_Card in the preview.
6. **The cap of 6, a Spec 03 change.** `ENDORSEMENTS_VISIBLE = 6`. Endorsements beyond the sixth sit in one native `<details>` labelled `vouch.showAll`. The cap applies in the preview too, so the two screens cannot drift. This changes one Spec 03 behaviour: the preview never collapsed before. No existing test used more than 6 received rows. The page still loads every endorsement and the cap only shortens it.
7. **The Top 8 has no empty slots and no count.** It is a plain list of the rows returned. Only the owner sees a prompt (`top8Prompt`) when it is empty.
8. **Preview cards link to the page.** Cards in the preview link to `/<handle>`. These links are navigation only (a `GET`, no write), so decision 013 ("read only by construction") still holds. Decision 013 carries the same line.
## Consequences
- The page shows exactly the rows `page_items` returned, in order. Visibility stays in the database.
- Adding a section means a renderer in the registry and an entry in the page's `sections`, not a new component.
- A very popular page can pass the `.in()` limit of the card read. Chunk the ids then.
- The page does not show `content` or other rows until their own spec adds a renderer.
