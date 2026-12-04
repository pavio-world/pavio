# Demo seed

Fills the hosted `pavio` Supabase project with an invented demo cast. Every name is made up.

## Run it

Needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SUPABASE_DB_URL` in `.env.local`. The script stops before writing if either URL does not point at the Pavio project.

```
npm run seed          # write the cast; safe to run again
npm run seed:verify   # run the seed twice and fail unless both fingerprints match
```

## What it creates

- Five demo logins (`<name>@demo.pavio.world`): Amina, Brian, Zawadi, Otieno, Wanjiru.
- Seven profiles: those five people plus two businesses, Kahawa Corner and Shamba Fresh Supplies, with business details and managers.
- Ten relationships (connections and follows), five circles (including Amina's private "the cabal" with Brian), thirteen content items (including one expired story) and nine vouches (including two hidden by their subjects).
- Five demo images uploaded from `assets/`: a Post cover (`public-media`), Amina's Update photo and three gallery photos (`private-media`). `seed:verify` also checks that Amina's photos show as 1 to a stranger (Otieno), 2 to a connection (Zawadi) and 3 to Brian.

All rows have fixed ids, so a second run changes nothing. Story times and the time of Amina's 24 hour Update are refreshed on every run, so they are left out of the fingerprint. Image uploads use upsert.

## Image sources

The five `.webp` files in `assets/` are invented flat illustrations (gradients and simple shapes, no people, no real photos) drawn by `make-assets.ts` with `sharp`. They have no EXIF and are about 5 to 8 KB each. They are original to this project, so there is no third party licence. Regenerate with `npx tsx supabase/seed/make-assets.ts`.

## Sample portraits

Four demo people (Amina, Zawadi, Brian, Otieno) get a profile photo, uploaded from `assets/portraits/` (close crops of the landing page portraits) to `public-media` as `<profile id>/avatar/portrait.webp`. These come from the sample portraits Dominic supplied. Wanjiru, Njoki and the businesses keep initials.

## Rules

This folder is one of the two places allowed to use the secret key (see `privacy.md`). The seed only touches the cast and never other profiles or users.
