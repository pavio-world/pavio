# Privacy review: Spec 05 vouches and the Top 8
Branch `spec/05-vouches-top8`. The privacy-reviewer report is appended below in task 18.1.

## Pre implementation checks
Run before any app code, against the hosted `pavio` project, by the implementing agent. Every probe ran inside `begin; ... rollback;` and left nothing behind.

### 1. Fact 9: `vouches.updated_at` leaked the hidden flag
**Severity: High** for the silence promise.
- **Finding.** `vouches.updated_at` was a granted column, and the trigger `vouches_set_updated_at` moved it on any update. Hiding a vouch (`hidden_by_subject`) therefore changed a column the author could read, so the author could tell that the subject had hidden it.
- **Evidence.** A rolled back probe moved `updated_at` from 2026-12-02 08:00:10 to 09:57:55.
- **Fix.** Migration `20261202152255_revoke_vouches_updated_at_select.sql` revokes select on the column from `anon` and `authenticated`. The trigger, policies, guards and functions are unchanged. Proof: `supabase/tests/21_vouches_updated_at.test.sql` (18 checks pass) and the edit to `09_circle_privacy`.
- **Result.** The author and the subject each get `42501` when selecting `updated_at`. The granted columns still read.

### 2. `vouch_received` notification (task 4.1)
- Three `vouch_received` rows were created, for a `public`, a `connections` and a `circles` vouch.
- `data` holds exactly `actor_handle`, `actor_display_name` and `actor_type`. It holds no vouch text, no audience word and no circle id.
- The subject of the `circles` vouch gets a notification, and `can_view` is true for them (decision NQ-1).
- All 13 assertions passed. The transaction was rolled back and no fixture row remained.

### 3. Column exposure (task 4.2)
- `audience`, `hidden_by_subject` and `updated_at` raise `42501` for the author and for the subject.
- The granted columns still read.
- `item_circles` returns zero rows to the subject.

### 4. Out of scope
`content_items.updated_at` is selectable, but `content_items` has no hidden flag, so nothing leaks through it. Not changed by this spec.

### 5. Known limit
A Hidden_Vouch is absent from the subject's Endorsements for every viewer, including the subject. This follows from the privacy rule that the subject's own view has no marker for it (decision 017).
