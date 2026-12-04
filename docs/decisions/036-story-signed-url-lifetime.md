# 036: Shorter signed URL lifetime for story files
Date: 4 December 2026
Spec: 08-stories (task 19.1; Requirement 34.3)
## Context
Story files sit in the private bucket and are served by signed URL. Gallery and status files use a longer window (decision 026). Stories are short lived and often circle only.
## Decision
Story file signed URLs last **120 seconds**.
## Consequences
- A leaked URL stops working sooner.
- A viewer who keeps a story open longer than the window needs a fresh URL on reload.
- The window is about 3 minutes in practice including cache margins, against 6 for gallery and status.
