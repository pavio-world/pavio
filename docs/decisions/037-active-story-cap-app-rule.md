# 037: Cap of 10 active stories as an app rule
Date: 4 December 2026
Spec: 08-stories (task 19.1; Requirement 34.3)
## Context
A profile should not have unlimited live stories.
## Decision
At most **10 active (unexpired) stories** per profile, enforced in application code when posting, not by a database constraint.
## Consequences
- **Known race:** two posts made at the same moment can both pass the count check, so a profile can briefly hold 11 or more. Stories expire after 24 hours, so it corrects itself.
- The race exposes no private data. Upgrade to a database check or lock if abuse appears.
