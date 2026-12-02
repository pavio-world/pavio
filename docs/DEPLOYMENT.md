# Pavio: deployment

Hosting is Vercel at `pavio.world`, with Supabase for the database, auth and storage. Never point any command at `pavio-prod` without Dominic's explicit instruction.

## Environments

| Environment | Database | Use |
|---|---|---|
| Local and preview | `pavio` (hosted dev project) | All building and testing |
| Production | `pavio-prod` if created, otherwise `pavio` | The public demo at `pavio.world`. Decide before launch. |

`pavio-prod` only receives migrations that already passed on `pavio`.

## Deploy steps

1. All spec pull requests are merged into `main`. Production builds from `main`.
2. In the Vercel project, set the environment variables from `docs/SECURITY.md`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY` and `AUTH_GOOGLE_ENABLED`. Add the AI and Last.fm variables when those features ship. Never set `SUPABASE_DB_URL`. Set `NEXT_PUBLIC_SITE_URL` to the URL of each environment.
3. In Supabase Auth, set the site URL to `https://pavio.world` and allow the redirect URLs for magic link and Google (`https://pavio.world/auth/callback`, plus `http://localhost:3000/auth/callback` for development and the preview URL pattern). The Google OAuth client redirect points at the Supabase callback URL, and `AUTH_GOOGLE_ENABLED=true` turns the button on.
4. Resend is the Supabase SMTP provider, with `pavio.world` verified and the sender `hi@pavio.world` (name Pavio). Check that Supabase emails sent per hour is 100 and that the magic link expiry is 3600 seconds.
5. Point the `pavio.world` domain at Vercel.
6. Only when Dominic asks, apply any pending migrations to the production project, in order, then run the security advisor and fix anything beyond the expected baseline.
7. Load the demo accounts (Amina, Brian and the cafe) with the seed, only when Dominic asks, and only invented data.
8. Deploy, then run through the demo flows by hand.

## Before the demo

- Every demo moment in `product.md` and `testing.md` works end to end.
- A privacy policy, terms and the 18+ sign up checkbox exist (see `docs/LEGAL.md`).
- One click demo accounts sign in.
- The PWA installs on Android and iPhone.
- The site is usable on a mid range phone on mobile data.
- English and Swahili have the same keys, with no missing text.
- The repository history reads clearly, since judges read it. No secrets or `.env` files are committed.
- The submission is in before 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi).

## Optional: rate limit on search
Anonymous searches have no rate limit in code (spec 04 decision g). A later option is a Vercel firewall rate limit rule on `/search`, set in the Vercel dashboard with no code change. It is not applied today. Consider it before public launch.

## Rollback

- **App:** in Vercel, promote the previous good deployment. This is instant and does not touch git.
- **Code:** `git revert` the bad commits on a branch and open a pull request. Never force push or rewrite pushed history.
- **Database:** never edit an applied migration. Write a new migration that reverses the change, with Dominic's approval. Never reset or drop on a hosted project.
- Small atomic commits make a revert cheap. Revert one thing, not a week of work.
