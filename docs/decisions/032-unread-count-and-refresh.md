# 032: Unread count and refresh
Date: 3 December 2026
Spec: 07-notifications (Requirements 6, 19)
## Context
The shell shows an unread badge on the Notifications link. It must stay cheap for any number of unread rows.
## Decision
1. **Bounded read.** `getUnreadCount` selects `id` for the Acting_Profile, known types and `read_at is null`, with `limit 10` (`BADGE_CAP + 1`). No exact count.
2. **The badge shows 1 to 9, then "9+".** `badgeOf` returns `null` for 0 or an error.
3. **The count is read in the app layout** after the acting context is known. A failed count renders the link with no badge and never fails the layout.
4. **Screen reader text** is a visible-hidden label with the count, and the badge itself is `aria-hidden`.
5. **Refresh.** `markAllRead`, `openNotification` and the relationship actions call `revalidatePath("/", "layout")`.
## Consequences
- After a client side navigation between app pages the layout is not rendered again, so the badge can be stale until the next full render or action. Accepted.
- No polling and no realtime in this spec.
