# 010: Create businesses through a definer function and close the direct insert

Date: 1 December 2026

Spec: 02-connections-circles (Requirements 13, 19 and 21.2, decisions g2, i, j and k)

## Context

A business may be created only while acting as your own person profile. An insert policy on `profiles` sees `auth.uid()` and the new row. It cannot see which profile the caller is acting as, so it cannot enforce that rule (`acts_as` takes the acting profile as an argument, and a policy has none). A client that inserts the profile, then `business_details`, then relies on triggers could also be interrupted and leave a business without details.

## Decision

`public.create_business(p_acting, p_handle, p_display_name, p_category, p_city, p_bio, p_dot_colour)` is `SECURITY DEFINER` with `search_path = ''`. It runs in one transaction and, before any insert, checks in this order:

1. `public.acts_as(p_acting)`, otherwise `PT403 acting.not_allowed`.
2. The acting profile exists and has type `person`, otherwise `PT403 business.must_act_as_person`.
3. The login controls fewer than 10 business profiles, counted from `profile_managers` rows of `auth.uid()` in any role joined to businesses of type `business`, otherwise `PT422 business.limit_reached`.

It then inserts the profile (type hard coded to `business`) and its `business_details` row, and returns only the new profile id. The owner is never a parameter. The existing trigger `private.profiles_after_insert` adds the owner row for `auth.uid()` and the all followers circle. Existing constraints and triggers validate handle, names, bio, city and category. There is no exception block, so any error rolls the whole call back. Execute is revoked from `public`, `anon` and `authenticated`, then granted to `authenticated` only. `auth.uid()` and `is_api_caller()` read the request claims, which do not change inside a definer function.

Migration 3 then changes `profiles_authenticated_insert` so an authenticated user may insert only `type = 'person'`. The immutability trigger already stops a person from being updated into a business, so no other path creates one.

The Business_Limit is 10 (decision k). The tenth call succeeds, the eleventh is refused. The check takes no lock, so two parallel calls by the same login could both count 9 and create an eleventh. This is accepted for a soft limit. If it ever needs to be strict, take an advisory lock on `auth.uid()` before the count.

## Consequences

- Every future way to create a business (an import script, an admin screen) must call `create_business` or use the secret key in the places where that key is allowed. A direct insert as `authenticated` fails.
- The security advisor warning count for `authenticated` executable functions rises from 27 to 28 (34 warnings in total). `AGENTS.md`, `docs/SECURITY.md`, `docs/DATABASE.md` and `PROGRESS.md` state the new baseline.
- Migrations 2 and 3 are applied in that order and approved separately, so the app never has a moment where no path creates a business.
- pgTAP tests cover the three checks, the rollback, the single owner row, the limit boundary and the closed insert policy.
