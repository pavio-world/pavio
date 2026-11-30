# Pavio: security

Privacy rules and how visibility is decided are in `.kiro/steering/privacy.md`. This file covers everything around them: sign in, secrets, environment variables, storage, the API surface and AI limits. Read both before touching any of it.

## Sign in

- Supabase Auth with email magic link and Google. Pavio stores no passwords.
- Session and token lifetimes are the Supabase defaults. Do not change them without writing a decision record.
- A login is not an identity. Every action is performed as a profile, and every rule checks the profile being acted as (`acts_as`), never only `auth.uid()`.
- Roles: `anon` (signed out), `authenticated` (signed in), and `service_role` (the secret key, which bypasses RLS). A person can manage several profiles through `profile_managers`, with a manager role.

## Secrets

The secret key rules are in `privacy.md` section 6 and `tech.md`. In short: only `src/lib/supabase/admin.ts` and `supabase/seed/` may use the secret key, and a hook blocks it elsewhere.

- Never commit a real `.env` file. Only `.env.example` is committed. Never print a secret in logs, errors, commits or chat.
- Anything prefixed `NEXT_PUBLIC_` is visible in the browser. Only the Supabase URL, the publishable key and the site URL may carry that prefix.

## Environment variables

Defined in `.env.example`. Real values live in `.env.local` for development and in the Vercel project settings for production.

| Variable | Scope | Used by | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | browser and server | Project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | browser and server | Safe in the browser because RLS protects data. |
| `NEXT_PUBLIC_SITE_URL` | public | app | Used for links and redirects. |
| `SUPABASE_DB_URL` | local only | property tests | Direct database connection. Points only at `pavio`, never `pavio-prod`. Never set in Vercel. |
| `SUPABASE_SECRET_KEY` | server only | `admin.ts`, seed | Bypasses RLS. Needed in Vercel, because `src/lib/ai/` records usage through `admin.ts`. Never `NEXT_PUBLIC_`. |
| `AI_API_KEY` | server only | `src/lib/ai/` | Never sent to the browser. |
| `AI_MONTHLY_SPEND_CAP_USD` | server only | `src/lib/ai/` | Global monthly cap. |
| `LASTFM_API_KEY` | server only | Last.fm route handler | Built last. |

## API surface

- Row Level Security is on for every table. Default grants are revoked and each function grant is deliberate.
- The Supabase advisor reports exactly 6 functions callable by `anon` and 27 callable by `authenticated`. That list is an allowlist. A new function is private until a migration grants it, because default execute grants are revoked (migration `setup_private_schema_and_privileges`). The advisor results are checked after every migration, and the baseline is exactly those 33 warnings.
- Security definer functions set `search_path = ''` and use fully qualified names.

## Storage

- `public-media` is public, 5 MB limit, JPEG, PNG and WebP only. It holds avatars, covers and images inside writing.
- `private-media` is private, 10 MB limit, same types. It holds gallery and story files and is read through signed URLs, and only when `can_view` allows the item that references the file.
- Files live under a folder named for the owning profile. Policies check that folder.

## AI and third parties

The rules are in `privacy.md` section 8 and `tech.md`. What to know here:

- `src/lib/ai/` calls `ai_can_call` (as the user) before the model, then `ai_record_call` after. `ai_record_call` can be executed only by `service_role`, so it runs through `admin.ts`. This is the one allowed production use of the secret key besides the seed. Do not look for a second place for it.
- Usage is stored per login and per Nairobi day in `ai_usage`, with a daily limit per user and a global monthly cap.
- Resend sends sign in emails as the Supabase SMTP provider. It receives email addresses and nothing else.

## Known open items

- Supabase Auth "leaked password protection" shows as a warning. It does not apply because there are no passwords. Dominic decides whether to silence it.
