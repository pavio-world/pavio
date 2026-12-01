# Privacy review: spec 02 connections and circles

**Result:** no Critical, High or Medium findings. Two Low findings and two test gaps.

**Tests run:** `supabase test db --linked` on files 18, 19 and 20. All pass (63 tests). Property tests were not run.

## Checks

All five checks pass.

1. **Circle silence.** `20_circle_silence` passes. The three migrations do not touch circle tables, triggers or policies:
   - `reserve_connections_and_business_handles` (20261201122139)
   - `create_business_function` (20261201123819)
   - `close_direct_business_insert` (20261201125900)

   The only policy change is `profiles_authenticated_insert`.
2. **A non owner cannot read circle names.**
   - Circle queries filter by owner, and RLS limits `circles` and `circle_members` to `acts_as(owner)`.
   - The detail page returns `notFound` identically for an invalid, missing or other owner's circle.
   - The page title is static.
   - `silence.test.ts` enforces that public, profiles and relationships code never imports `features/circles`.
3. **`create_business`.** It is `security definer` with `search_path ''`. It checks `acts_as`, person type and the limit of 10. Execute is revoked from `public` and `anon`. It returns only the new id, with fixed error codes. The policy change means no direct business insert is possible.
4. **Profile page reads.** It reads only `PUBLIC_PROFILE_COLUMNS`, `business_details(category)` and `relationship_counts`.
5. **Logging.** No `console.*` call prints `error.message`. `logDbError` logs scope and code only. `silence.test.ts` enforces this.

## Findings

- **Low 1.** `getMembers` (`src/features/circles/queries.ts:28-37`) filters only by `circle_id`. It is safe because RLS guards the table and the page calls `getCircle` first. Fix: a one line comment that RLS is the guard (applied in a separate commit).
- **Low 2.** The `addMember` and `removeMember` actions send no owner filter. RLS rejects non owners and nothing leaks.

## Gaps

- No pgTAP test reads `circles` or `circle_members` as a non owner after the new migrations. The earlier spec covers it.
- No test runs `getMembers` or the circle pages against a non owner session.
