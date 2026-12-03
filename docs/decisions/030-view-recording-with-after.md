# 030: View recording with after()
Date: 3 December 2026
Spec: 07-notifications (Requirements 8, 19)
## Context
Opening a public page must record a profile view (`record_profile_view`) without slowing the page or relying on JavaScript.
## Decision
1. **Record in `after()` inside the public page Server Component.** It runs after the response is sent, with no added latency.
2. **Why not the alternatives.** Recording during render would delay the page and run on prefetch-like renders. A client action needs JavaScript and can be skipped or forged more easily.
3. **The Supabase client is created during render and handed to the callback.** `after()` in a Server Component cannot read `cookies()` or `headers()` inside its callback.
4. **A business viewer is recorded under its own name** (the Acting_Profile), never under the person behind it.
5. **One call per render.** A relationship action refreshes the page and renders it again, so a second call can happen. The Database keeps one row per viewer, page and Nairobi day and sends no second notification.
6. **Exclusions** are decided by the pure `shouldRecordView`: a viewer who is not signed in and onboarded (signed out, or signed in without a profile yet), a prefetch request, and any page the viewer manages (their own page and every business page they manage, not only the Acting_Profile's own).
## Consequences
- Only one source file calls `record_profile_view`, and the silence test checks that the page calls `recordView` once, inside `after(`.
- A failed record is not shown to the viewer.
- Profile view retention is still an open gap (see `docs/LEGAL.md`).
