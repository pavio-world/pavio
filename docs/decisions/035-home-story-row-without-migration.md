# 035: Home story row without a migration (planned, deferred)
Date: 4 December 2026
Spec: 08-stories (task 19.1; Requirement 34.3)
## Context
The home screen should show a row of people who have stories you can see.
## Decision
**Status: designed, not built.** Optional task 9 was cut from Spec 08. Only the profile ring exists. This records the planned approach for later.
- No migration. Take at most 20 candidate profiles (people you are connected to or follow).
- Call `page_items` once per candidate to find out whether a visible story exists, so visibility still comes from `can_view`.
- Cap at 20 candidates to bound the number of calls.
## Consequences
- Nothing in the app implements this yet. Do not assume the home row exists.
- Cost is up to 20 `page_items` calls per home load. Revisit with a database function if that is too slow.
