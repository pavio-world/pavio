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
A Hidden_Vouch is absent from the subject's Endorsements for every viewer, including the subject. An author who saw their vouch in the subject's Endorsements and later no longer sees it can infer that it was hidden or removed. The product accepts this. No code change (decision 017).

## Privacy-reviewer report (task 18.1)

Verdict: PASS. No Critical or High findings. Read only review: the reviewer ran no tests.

### Confirmations

1. **Author, subject, stranger reads.** The author reads only `WRITTEN_COLUMNS` (`queries.ts:11`). The audience comes only through `item_audience` (author only, circle ids never names), and the page keeps only the boolean `narrowed`. The subject sees body, author and date, with no audience or circles. Strangers see public vouches only, through `can_view`. `page_items` returns the audience only when the viewer is the owner, and the received branch returns a null audience. Search trust counts featured public vouches only; hidden ones still count.
2. **Hidden flag.** `hidden_by_subject` reaches the app only through `my_received_vouches`, which requires `acts_as(p_subject)`. Column grants withhold `hidden_by_subject` and the audience. The hide update is filtered to the acting subject. Card models carry no hidden, audience or circle field.
3. **Audience and circles.** They never reach a subject, a card or a stranger page. `silence.test.ts` guards against `features/circles` imports under vouches and `(public)`.
4. **Notification.** `vouch_received` data holds only `actor_handle`, `actor_display_name`, `actor_type` and the reference id. A circles only vouch still notifies the subject (NQ-1).
5. **`updated_at`.** The revoke is effective and no app code selects the column. The trigger still moves it. Test 21 shows hide, body edit, `set_item_audience` and `set_top8` still work. The edit to test 09 only drops `updated_at`.
6. **Caching and viewer identity.** The proxy sends `private, no-store` on the sign in redirect and on every profile path. `/vouches` is in `APP_ROUTES` and `NETWORK_ONLY_PREFIXES`. The viewer id comes from the session only. A forged prefetch header can only reduce output.
7. **Reserved handle.** The reserved handle migration is confirmed.
8. **Secret key and imports.** The secret key appears only in `admin.ts` and `supabase/seed`. No `features/circles` import exists under `(public)`.

### Medium: absence inference

An author who saw their vouch in the subject's Endorsements and later no longer sees it can infer it was hidden or removed. Accepted. Section 5 and decision 017 now say so. No code change.

### Low findings (accepted or optional)

- Test 09 compares columns by hand. Optional follow up: compare `information_schema.column_privileges`.
- Prefetch renders no sections. The guard is safe. Note for the router cache: a prefetched page shows no vouch rows.
- The reserved handle `vouches` was checked against `profiles` in task 2.1, and no profile had it.

### Not covered

Tests were not run by the reviewer (they pass per task 17.1). Property tests were not run, since `can_view` and the policies did not change.
