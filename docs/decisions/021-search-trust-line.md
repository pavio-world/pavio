# 021: The trust line on the search result card
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirement 16)
## Context
Decision 016 kept `search_trust` in the view model and rendered nothing, because no vouches existed. Vouches now exist and the number can be shown.
## Decision
1. **Show it only above 0.** The Result_Card renders "Vouched for by N people" (`search.card.trust.many`, with a singular form `search.card.trust.one` for 1), in English and Swahili. At 0 nothing is rendered.
2. **No new query.** The value is the `search_trust` column that `search_profiles` already returns, copied by `toResultCard` into `searchTrust`.
3. **What it counts.** The number of people who feature the profile in their Top 8 with a public vouch. It includes a vouch the subject has hidden from their own page (NQ-4). A subject cannot decline a vouch, and a hide changes only the subject's page.
4. **Decision 016 is not edited.** This record replaces its point 1 ("kept, not shown"). The rest of 016 stands.
## Consequences
- The number can be higher than the endorsements a visitor sees on the page, because hidden vouches are counted and the cap shortens the list. This is a known limit.
- Search stays public only: only public vouches count, so the line leaks nothing private.
- The number also cannot be used to detect a hide, because a hide does not change it.
- A subject declining a vouch is recorded in `docs/future-features.md`.
