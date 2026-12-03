# 031: Notification rows and keyset paging
Date: 3 December 2026
Spec: 07-notifications (Requirements 1, 2, 3, 19)
## Context
A notification row stores a type, an actor and a small data snapshot. The screen must show current information, survive missing data, and page without a total or JavaScript.
## Decision
1. **Rows are built from `type` and `actor_profile_id`** by the pure `buildRow`. The current card (`getCardProfiles`) is used first. The snapshot (`actor_handle`, `actor_display_name`) is the fallback when the card read fails.
2. **Neutral row.** With no actor or no usable name, the row shows a translated neutral name and no link. It never says anything was hidden.
3. **Unknown types are left out** of the list, the count and mark all, through one `KNOWN_TYPES` list. A weekly row with an invalid count is left out.
4. **Keyset paging.** Order is `created_at desc, id desc`, 20 per page, `PAGE_SIZE + 1` rows read to decide `hasMore`. No total (as in decision 015).
5. **The Cursor keeps the raw microsecond `created_at` string** from PostgREST. It never goes through `Date`, which would cut it to milliseconds. `parseCursor` is strict and returns `null` on any problem, which also keeps the filter text safe.
6. **The Older link** is `/notifications?before=<cursor>` with `encodeURIComponent` on the value, `prefetch={false}`.
## Consequences
- The `or(created_at.lt..., and(created_at.eq..., id.lt...))` filter text was NOT verified against the hosted project. It is verified only by unit tests against an in memory list. Task 3.2 is open for Dominic.
- The Older link needs no JavaScript.
