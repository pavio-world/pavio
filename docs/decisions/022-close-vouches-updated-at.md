# 022: Close `vouches.updated_at`
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirements 18, 25, 29)
## Context
During the spec an audit (Fact 9) found that `anon` and `authenticated` held column select on `vouches.updated_at`, and that the trigger `vouches_set_updated_at` overwrites the column on every update. When a subject hides a vouch, `updated_at` moves. An author who read `updated_at` of their own vouch before and after could detect the hide. A probe inside a transaction that was rolled back moved the value from 2026-12-02 08:00:10 to 09:57:55. The leak is rated High for the silence promise.
## Decision
1. **Revoke the column.** Migration `20261202152255_revoke_vouches_updated_at_select.sql` runs `revoke select (updated_at) on table public.vouches from anon, authenticated;`. Dominic approved it after a description of what it revokes, what it keeps and the rollback.
2. **Keep the trigger.** The database still maintains the column. Only reading it is closed. Every write path still works.
3. **A test proves it.** `supabase/tests/21_vouches_updated_at.test.sql` checks that neither role can select the column, that the granted columns are still readable, that `audience` and `hidden_by_subject` remain unreadable, that the author and the subject get a permission error on `updated_at`, that a hide still works, that the trigger still moves the column, and that it ends with `rollback;`.
4. **Rollback is a new forward migration**, never an edit of the applied one: `grant select (updated_at) on table public.vouches to anon, authenticated;`.
5. **No property test.** The change alters a column privilege, not a policy, guard or function, and property tests were out of scope for this spec by Dominic's instruction. The pgTAP file is the proof. A clean run of every property file before launch is a row in `docs/LEGAL.md`.
6. **`content_items.updated_at` is out of scope.** It is selectable, but `content_items` has no hidden flag, so nothing leaks through it. It is not changed here.
## Consequences
- Nothing in `src/`, `supabase/seed/` or `tests/` selected the column, so no code changed.
- A later feature that needs "last edited" on a vouch must read it through a function, not a column grant, and must not reveal a hide.
- The generated types are unchanged, because column privileges do not appear in them.
- Decision 017 still stands: the author can notice a hide only by looking at the subject's page.
