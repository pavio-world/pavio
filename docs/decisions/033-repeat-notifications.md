# 033: Repeat notifications
Date: 3 December 2026
Spec: 07-notifications (Requirement 19; task 13.1)
## Context
Follow, unfollow, follow again, and request, cancel, request again each create a new `new_follower` or `connection_request` notification. Each adds one unread item for the recipient.
## Decision
Dominic chose **Option 1, no change.** Options considered and not chosen:
2. One unread notification per actor, recipient and type.
3. A time window that merges repeats.
4. A rate limit on relationship changes.
## Consequences
- Repeats are notification noise only. They reveal nothing private. The badge cap ("9+") and the page size limit what a recipient sees.
- Abuse tools (blocking, reporting) are a separate gap.
- To be revisited later. The idea is recorded in `docs/future-features.md`.
