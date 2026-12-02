# 013: The preview is read only by construction
Date: 2 December 2026
Spec: 03-view-as (Requirements 14, 17, 22.10)
## Context
Previewing must leave no trace. The simulated viewer must never see a story view recorded, a profile view counted, a notification sent or a relationship created because the owner looked. The preview also shows a button that, on the real page, would write (connect or follow). A bug here would be silent, so the guarantee should not rest on care alone.
## Decision
Four layers, each checked by a test.
1. **No write imports.** Nothing under `src/features/view-as/` or `src/app/(app)/view-as/` imports a Server_Action, the admin client, or `relationship-button.tsx`. It makes no `.insert(`, no `fetch` or `sendBeacon`, and sets no cookie or `localStorage` value.
2. **A disabled button.** `DisabledRelationshipButton` is a separate component: a disabled `Button` with a short note. Its label (Connect on a person page, Follow on a business page), disabled state and note are the same for every simulated viewer. It is never hidden and never replaced by an enabled button.
3. **`stable` database functions.** `view_as`, `private.page_items`, `private.can_view` and `private.story_label` are declared `stable`, so Postgres rejects any data change inside them. The preview calls none of the others that record anything (`record_profile_view`, story views, search appearances, notifications). The privacy review reads the live definitions to confirm this.
4. **No remembered viewer.** The chosen viewer lives only in the `viewer` query parameter. It is not stored in a cookie, `localStorage` or the database, so reloading in a new session starts as "A stranger".
`src/features/view-as/silence.test.ts` is the source scan that enforces layers 1 and 4 and the circle rule of decision 012. It reads every non test source file in the feature folder and the route folder and fails on forbidden names (`can_view`, `page_items`, `story_label`, `record_profile_view`, content and view tables, `notifications`, `admin`), forbidden imports (the write actions of relationships, circles, profiles and business, the real relationship button, the admin client), circle imports outside `picker-data.ts`, circle fields outside the picker, writes and memory (`cookies().set`, `localStorage`, `.insert(`), network calls, and `console` calls that print `.message`.
## Consequences
- A new file in the preview that imports a write path fails the scan before review. Fixing it means moving the write elsewhere, not editing the test.
- The scan is a text check. It does not prove a database function is `stable`; that stays the privacy reviewer's job and a future migration that changes one of those functions must keep the volatility.
- A later renderer that needs a write (for example a like button) cannot live in the registry. It must be a separate component outside the preview, or the rule must be changed here first.
- The preview shows the disabled button even when the real button would hide, for example for a viewer who is already connected. This is deliberate: one fixed state is easier to trust than a simulated one.
- Cards in the preview link to `/<handle>` as navigation only (a `GET`, no write), so "read only by construction" still holds (decision 019).
