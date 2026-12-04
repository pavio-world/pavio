# 034: One story per viewer request, by id
Date: 4 December 2026
Spec: 08-stories (task 19.1; Requirement 34.3)
## Context
A viewer opens a person's stories one at a time. Loading every story for a handle in one request would make one slow or failing item affect the rest.
## Decision
The viewer route is `/[handle]/stories?id=<story id>`. Each request loads exactly one story, by id, through the shared visibility check (`can_view`). An unknown, hidden or expired id gives the same not found answer.
## Consequences
- A viewer cannot learn about other stories, or whether one exists, from a single request.
- Moving to the next story is a new request. There is no preloaded list in the page.
- Auto advance is not built (see `docs/future-features.md`).
