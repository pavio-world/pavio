# 018: The vouch button and the form routes
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirements 1, 2)
## Context
The profile page must offer "Vouch", "Edit your vouch" or nothing, and the create and edit forms need a home. The form needs the author's circle names for the audience picker, and the circle silence test forbids public profile code from importing circle code.
## Decision
1. **One decision function.** `decideVouchButton(viewer, page, relationship, existingVouchId)` in `src/features/vouches/button-state.ts` returns `none`, `sign_in`, `vouch` or `edit`. It is pure and the first matching row wins. The nine rows are: signed out gives `sign_in`; a viewer without a finished profile gives `none`; a page the viewer manages gives `none`; a business viewing a person gives `none`; an existing vouch about this page gives `edit`; the same type with an accepted connection gives `vouch`; a person who follows a business gives `vouch`; anything else (including two profiles that are not connected) gives `none`.
2. **The database stays the rule.** The button only picks what to show. `vouches_guard_insert` still refuses any vouch the viewer may not write. A wrong button can waste a click and cannot create a vouch.
3. **Form routes.** `/vouches/new?to=<handle>` creates and `/vouches/[id]/edit` edits. Both live under `src/app/(app)/vouches/` and read the author's circles with `listCircles` in the route file. The form component receives plain `{ id, label }` props, and nothing under `src/features/vouches/` imports `features/circles`.
4. **The handle goes in `?to=`.** A handle is public, so it is safe in a URL and in `?next=`. Vouch text never goes in a URL. A missing, malformed or unknown handle, and a non uuid, missing or foreign vouch id, all answer the same 404.
5. **No `loading.tsx`** under `/vouches`. `new` and `[id]/edit` call `notFound()`, which must answer 404 before streaming starts. `/vouches` uses `<Suspense>` inside its page instead.
6. **Prefetch off.** Vouch links use `prefetch={false}`.
## Consequences
- The button logic is covered by a table test of the rows, and the same rows hold if the relationship model grows, because only `decideVouchButton` changes.
- The form routes are `(app)` routes: signed out requests are redirected to sign in, and `vouches` is a reserved handle so no profile can shadow the route.
- The three "not found" cases of the edit route look identical, so a visitor cannot learn whether another author's vouch exists.
- Two sign in links can sit side by side for a signed out visitor ("Sign in to connect" and "Sign in to vouch"). Accepted for now.
