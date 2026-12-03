# Demo steps: the six notification types

How to see each Notification_Type by eye on `pavio`. Spec 07, task 13.3.

Demo logins are `<name>@demo.pavio.world` (Amina, Brian, Zawadi, Otieno, Wanjiru, Njoki). Sign in the way you normally do for demo accounts. Nothing here needs a credential written down.

## What the seed already gives you

The seed (`supabase/seed/`, read only) inserts relationships and vouches through normal SQL, so the Spec 00 triggers fire. It never calls `record_profile_view` and never runs the weekly job.

| Type | In the seed? |
|---|---|
| `connection_request` | Yes, from each seeded connection (inserted pending), if the seed ran on this database. |
| `connection_accepted` | Yes, the seed then accepts them. |
| `new_follower` | Yes, for Kahawa Corner (Amina, Zawadi and Otieno follow it). |
| `vouch_received` | Probably, for the seeded vouches. Not checked against the database. |
| `profile_viewed` | No. Nothing in the seed records a view. |
| `weekly_search_appearances` | No. Only the weekly job creates it. |

The seed also blocks some of the steps as first written, so some steps use another demo account:

- Brian and Amina are already connected, and Brian already vouched for Amina.
- Brian owns Kahawa Corner, so he cannot follow it.
- Otieno is not connected to Amina. Njoki is connected to Amina but does not follow the cafe.

## Steps

1. **`profile_viewed`.** Sign in as Brian. Open `/amina`. Sign in as Amina and open Notifications: a "viewed your page" item names Brian.
2. **`connection_request`.** Sign in as Otieno (not Brian, who is already connected). Open `/amina` and press Connect.
3. **Count and list.** Sign in as Amina. The header shows an unread count. Open Notifications. The request from Otieno is there. Opening an item marks it read and the count drops.
4. **`connection_accepted`.** As Amina, open `/connections` and accept Otieno's request. Sign in as Otieno and open Notifications: the accepted item is there.
5. **`new_follower` for the cafe only.** Sign in as Njoki. Open `/kahawacorner` and press Follow. Sign in as Brian (he owns the cafe). Open Notifications as himself: the follower item must not appear. Switch to Kahawa Corner in the switcher and open Notifications: Njoki's follow appears there.
6. **`vouch_received` with no vouch text.** Sign in as Njoki. Write a vouch for Amina (they are connected). Sign in as Amina and open Notifications. The item says Njoki vouched for you and shows no vouch text. Tapping it leads to the Received tab of `/vouches`.
7. **`weekly_search_appearances`.** The app cannot create this. Choose one:
   - Wait for the schedule: Monday 05:00 UTC.
   - Run it yourself: open the Supabase SQL editor on the `pavio` project (not `pavio-prod`) and run `select private.send_weekly_search_summaries();`. Then sign in as a profile that appeared in search during the week and open Notifications. A profile with no search appearances gets nothing.

## Notes

- Step 6 assumes one vouch per author and subject pair. If Njoki cannot vouch, use Zawadi or Wanjiru for another person Amina has not been vouched by.
- Steps 2 to 4 change data on `pavio`. They are not rolled back. Run them once before the design review screenshots.
