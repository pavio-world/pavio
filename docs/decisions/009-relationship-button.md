# 009: One pure function decides the relationship button

Date: 1 December 2026

Spec: 02-connections-circles (Requirement 2.22)

## Context

The public profile page must show one of nine button states: `none`, `sign_in`, `finish_setup`, `connect`, `request_sent`, `respond`, `connected`, `follow`, `following`. The answer depends on the viewer (signed out, signed in but not set up, or onboarded), the acting profile and its type, the pages the login manages, the type of the page being viewed, and the relationship row between the two profiles. If those rules were written inside components, they would be copied and drift apart.

## Decision

`decideButton(viewer, page, relationship)` in `src/features/relationships/button-state.ts` is the only place the state is decided. It is pure: no Supabase, no Next. Rules are evaluated top to bottom and the first match wins, so a state from rows 5 to 12 is returned only when rows 1 to 4 did not match.

| # | Viewer | Page | Relationship | Result |
|---|---|---|---|---|
| 1 | signed out | any | any | `sign_in` |
| 2 | signed in, not onboarded | any | any | `finish_setup` |
| 3 | onboarded, managed ids contain the page id | any | any | `none` |
| 4 | onboarded, acting business | person | any | `none` |
| 5 | onboarded, acting person | business | outgoing follow | `following` |
| 6 | onboarded, acting person | business | anything else | `follow` |
| 7 | onboarded, same type | same type | none | `connect` |
| 8 | onboarded, same type | same type | connection, accepted | `connected` |
| 9 | onboarded, same type | same type | connection, outgoing, pending or declined | `request_sent` |
| 10 | onboarded, same type | same type | connection, incoming, pending | `respond` |
| 11 | onboarded, same type | same type | connection, incoming, declined | `connect` |
| 12 | onboarded, same type | same type | a follow row (cannot exist for this shape) | `connect` |

Declined reads as pending to the sender. The database already masks this: `my_relationships` returns `pending` to the requester of a declined connection (decision 003). Row 9 also maps an outgoing `declined` to `request_sent`, so the guarantee does not depend on the mask alone. Row 11 covers the other side: when the person who declined later views the requester's page, they see `connect`, and pressing it calls `request_relationship`, whose guard replaces the declined row.

The page and the client component `relationship-button.tsx` only render the returned state.

## Consequences

- The table is tested with fast-check against an independent reference table, plus one example per row.
- A new state needs one row in the function and one render case in the component.
- TypeScript never decides who may connect. The function chooses which button to show, nothing more. The database triggers and RPCs still reject every illegal request (self, managed page, business to person, duplicates), and their error messages map to translated keys through the Error_Map.
- A viewer who tampers with the client can at most send a request the database refuses.
