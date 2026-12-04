# 038: The `story` renderer in the shared registry
Date: 4 December 2026
Spec: 08-stories (task 19.1; Requirement 34.3)
## Context
Profile sections render through the shared section registry (decisions 011 and 019), which View as also uses.
## Decision
Add a `story` renderer to the shared registry.
- It is gated by the `stories` feature flag. With the flag off it renders nothing.
- Expired stories are skipped.
## Consequences
- The real page and View as show the same stories, because both use the registry and `can_view`.
- Turning the flag off hides stories without removing data.
