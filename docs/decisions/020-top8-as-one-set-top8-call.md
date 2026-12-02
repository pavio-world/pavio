# 020: Every Top 8 change is one `set_top8` call
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirements 5, 6, 7)
## Context
The Top 8 is an ordered list of at most 8 featured vouches. The user can feature, remove, move up, move down and swap. The database already offers `set_top8(p_author, p_vouch_ids)`, which replaces the whole list at once.
## Decision
1. **Operations run on the server.** `saveTop8` takes one operation (`feature`, `unfeature`, `up`, `down` or `swap`). It reads the author's current list from the database with `getFeaturedIds`, applies the operation with the pure functions in `top8-logic.ts`, and makes one `set_top8` call with the resulting ids. The browser never sends a whole list.
2. **The acting profile comes from the Acting_As_Helper**, never from a form field.
3. **Typed refusals.** The logic returns `full`, `duplicate` or `not_featured` instead of throwing. `full` shows the "Top 8 is full" message and the swap choice. The others show "the list changed, reload", because they mean the user's page was out of date.
4. **Swap semantics.** `swap(outId, inId)` puts the new vouch at the old one's index, so the order of the rest does not change.
5. **Idempotent where it can be.** Removing an absent id, and moving the first item up or the last item down, return the list unchanged and still save.
6. **Gaps close on the next save.** The database may hold gaps in `top8_position` (for example after a delete). The list read orders by position, and the next `set_top8` writes consecutive positions.
7. **Always reload.** The action calls `revalidatePath("/vouches")` on success and on failure, so the screen re-reads the stored list.
## Consequences
- Two tabs that both change the list do not overwrite each other with stale whole lists. The second operation applies to what is stored.
- Reordering costs one read and one write. This is fine at 8 items.
- The database still enforces the cap of 8 and authorship. The app logic exists to give clear messages and to build a valid list.
- Drag and drop is not built. Up and down buttons keep it simple and work on a phone.
