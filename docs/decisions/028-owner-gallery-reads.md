# 028: Owner gallery reads
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 5, 17)
## Context
The owner's `/gallery` screen must show each photo's audience and let the owner pick circles. `content_items` has no select grant on `audience`, and circle ids and names are sensitive (silence rules).
## Decision
1. **`audience` and circle ids come only from `item_audience`**, one RPC call per photo, in parallel, for at most 24 photos per page. A batch function would be a new migration, so none was added.
2. **Circle choices come from `listCircleChoices`**, which returns plain `{ id, label }` pairs. The route files (`gallery`, `edit`, `business/edit`) call it and pass the pairs down. Nothing under `src/features/content` imports `features/circles`.
3. **`queries.ts` is the only file that names `content_items`.** Owner reads select `id, details, created_at` (and `expires_at` for the Update) with `owner_profile_id = acting`.
4. **No file reads `item_circles`, `private_name`, a member label or `story_views`.** The silence test enforces it.
5. **The Update's audience is not read back.** Every save asks for it again, defaulting to `connections`.
6. **`updatePhoto` changes the caption, then calls `set_item_audience`**, and stops on the first error.
## Consequences
- The gallery page makes up to 24 `item_audience` calls. Replace them with one function if pages grow (shortcut noted in the design).
- Circle names shown in the picker are the owner's own private names, shown to the owner only.
