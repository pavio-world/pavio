# Requirements Document

## Introduction

Spec 01 builds the empty but real application around the database that Spec 00 finished. It delivers a working, deployable shell: the Next.js app scaffolded into the existing repository, the Pavio design system, English and Swahili translations, the Supabase clients and session refresh, magic link and Google sign in, first sign in onboarding that creates the person profile, the acting as profile selector, the public landing page, draft legal pages, the PWA frame and the security baseline.

This spec builds no profile pages, relationships, circles, search, content, business creation, demo account buttons, 2006 mode or AI themes. Those belong to later specs.

Done means: Dominic can run the App, sign in with a magic link (and with Google once he has configured it), create his person profile, see an App_Shell that switches between his profiles, change language and theme, install the App as a PWA, and the type check, unit tests, lint, build, the touched pgTAP files, the advisors and the privacy, security and design reviews all pass.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, then the other steering files, `AGENTS.md`, the docs in `docs/`, and the Spec 00 requirements and design. Facts below about the database come from the applied migrations in `supabase/migrations/` (mainly `20261125195133_create_lookup_tables.sql`, `20261125211353_create_profiles_and_acts_as.sql` and `20261125211434_fix_profiles_insert_policy_initplan.sql`).

## Glossary

- **App**: the Next.js App Router application built by this spec under `src/`.
- **Repository**: the existing `pavio` git repository, which already holds `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.kiro/`, `supabase/`, `tests/property/` and `src/lib/supabase/types.ts`.
- **Property_Suite**: the fast-check tests in `tests/property/`, run with `npm run test:property`.
- **Seed_Script**: `supabase/seed/seed.ts` and `verify.ts`, run with `npm run seed` and `npm run seed:verify`.
- **Unit_Suite**: Vitest unit tests in `src/**/*.test.ts`, run with `npm test`.
- **E2E_Suite**: Playwright tests in `tests/e2e/`, run with `npm run test:e2e`.
- **pgTAP_Suite**: the database tests in `supabase/tests/`.
- **Approved_Libraries**: the libraries named in `.kiro/steering/tech.md` and in the "Approved libraries" section of `docs/ARCHITECTURE.md` (`next`, `react`, `tailwindcss`, `zod`, `@supabase/supabase-js`, the Serwist packages, `vitest`, `fast-check`, `@playwright/test`), plus the libraries Dominic approved for this spec: `@supabase/ssr`, the shadcn/ui dependencies (Radix primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`), `server-only`, and `eslint` with `eslint-config-next`. `next-themes` is not approved.
- **Design_Tokens**: the colours in `.kiro/steering/design-system.md`: brand blue `#2850F0`, brand terracotta `#C8553D`, terracotta text `#A83F2B`, link on dark `#609AF8`, the light and dark neutrals, the semantic colours and the six dot colours with their light and dark values.
- **Theme_Mode**: one of `light`, `dark` or `system`. `system` follows the operating system setting.
- **Theme_Cookie**: the cookie that stores the chosen Theme_Mode. It is the only place the Theme_Mode is stored.
- **Site_Config**: `src/config/site.ts`, holding the product name, tagline, domain and colours.
- **Flags_Config**: `src/config/flags.ts`, holding the feature flags `stories`, `groups`, `chat`, `activity`, `mode2006` and `aiThemes`.
- **String_Catalogue**: the two files `src/config/strings/en.ts` and `src/config/strings/sw.ts`, with flat quoted keys such as `"profile.connect": "Connect"`.
- **T_Helper**: the `t()` function in `src/lib/i18n/` that returns the string for a key in a given language.
- **Interface_Language**: the language, `en` or `sw`, in which the App shows its text to the current visitor.
- **Language_Cookie**: the cookie that stores the Interface_Language of a Signed_Out_Visitor.
- **Browser_Client**: `src/lib/supabase/client.ts`, the Supabase client for client components, created with the publishable key.
- **Server_Client**: `src/lib/supabase/server.ts`, the Supabase client for server components, server actions and route handlers, created from the signed in user's session so RLS applies.
- **Admin_Client**: `src/lib/supabase/admin.ts`, the only App module allowed to read the Supabase secret key, server only.
- **Session_Refresh**: the request interception file the current Next.js version requires (named `proxy.ts` in Next.js 16, `middleware.ts` before it) that refreshes the Supabase session on every matched request.
- **Signed_Out_Visitor**: a browser with no valid Supabase session.
- **Signed_In_User**: a browser with a valid Supabase session (one `auth.users` row).
- **Person_Profile**: the one `profiles` row of type `person` owned by a Signed_In_User (`owner_user_id`).
- **Onboarded_User**: a Signed_In_User who has a Person_Profile and a Terms_Acceptances_Table row for the current version of both the `terms` and the `privacy` document.
- **Google_Flag**: the server only environment variable `AUTH_GOOGLE_ENABLED`. Google sign in is enabled only when its value is exactly `true`.
- **Managed_Profile**: any profile returned for the Signed_In_User by the database function `public.my_profiles()`: the Person_Profile and every business the user manages.
- **Acting_Profile**: the Managed_Profile the Signed_In_User is currently acting as.
- **Acting_Cookie**: the cookie that stores the id of the chosen Acting_Profile.
- **Acting_As_Helper**: the server helper that returns the Managed_Profiles and the Acting_Profile.
- **Profile_Switcher**: the control in the App_Shell that lists the Managed_Profiles and changes the Acting_Profile.
- **Handle**: the public identifier of a profile. The database accepts only `^[a-z][a-z0-9_]{2,29}$`, unique case insensitively, and rejects words in `public.reserved_handles` with `PT422 profile.handle_reserved`.
- **Reserved_Handles**: the rows of `public.reserved_handles`. The table has RLS on, no policies and no grants, so the API cannot read it.
- **Dot_Colour_Key**: one of `terracotta`, `cherry`, `mustard`, `jade`, `lagoon`, `violet` (enum `public.dot_colour`, default `terracotta`).
- **Onboarding_Flow**: the screen a Signed_In_User without a Person_Profile sees, which creates the Person_Profile.
- **Terms_Checkbox**: the unticked checkbox "I am 18 or older and I accept the Terms and Privacy Policy" (decision 004).
- **Terms_Acceptances_Table**: the new table `public.terms_acceptances` that records which login accepted which document version and when.
- **Error_Map**: `src/lib/supabase/errors.ts`, which turns a database error code and message key into a T_Helper key (Spec 00 design, "Error Handling").
- **App_Shell**: the layout of the signed in route group `(app)`: header, Profile_Switcher, navigation placeholders, language and theme controls and sign out.
- **Landing_Page**: the public page at `/`.
- **Legal_Pages**: the draft pages at `/terms` and `/privacy`.
- **Operator_Placeholder**: the clearly marked placeholder for the operator name and address that `docs/LEGAL.md` requires until a lawyer confirms the operator.
- **Not_Found_Page**: the single page shown for a missing route, a missing item or an item the viewer may not see.
- **Manifest**: the web app manifest served by the App.
- **Service_Worker**: the Serwist service worker registered by the App.
- **Offline_Page**: the page the Service_Worker shows when a navigation fails without a network.
- **Security_Headers**: Content-Security-Policy, Strict-Transport-Security, frame ancestors, Referrer-Policy and X-Content-Type-Options.
- **CSP_Nonce**: the random value the Session_Refresh generates for each page request and places in the Content-Security-Policy `script-src` directive and on every inline script of that response.
- **Advisor_Baseline**: the expected Supabase security advisor output: 6 `anon` function warnings, 27 `authenticated` function warnings and the leaked password protection warning, and nothing else.
- **Dominic_Step**: a setup step only Dominic can perform, because it needs his accounts or credentials.

## Requirements

### Requirement 1: Scaffold Next.js into the existing Repository

**User Story:** As Dominic, I want the Next.js app added to the existing repository without losing anything Spec 00 built, so that every later spec only adds features.

#### Acceptance Criteria

1. THE App SHALL use the Next.js App Router, React and TypeScript with `"strict": true`.
2. WHEN the App is scaffolded, THE developer SHALL merge the Next.js configuration into the existing `package.json`, `tsconfig.json`, `vitest.config.ts` and `.gitignore` and SHALL leave `.kiro/` unchanged, instead of running a generator that overwrites those files.
3. THE `tsconfig.json` SHALL type check the App source under `src/`, `tests/property/`, `tests/e2e/`, `supabase/seed/` and `vitest.config.ts` with `npm run typecheck`.
4. THE App SHALL follow the folder layout in `.kiro/steering/structure.md`: routes in `src/app/` with the groups `(public)` and `(app)` and the folder `api/`, shared UI in `src/components/`, feature code in `src/features/<feature>/`, Supabase clients in `src/lib/supabase/`, the T_Helper in `src/lib/i18n/`, and configuration in `src/config/`.
5. THE `package.json` SHALL define the scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test` and `test:e2e`.
6. THE `package.json` SHALL keep the scripts `test:property`, `seed` and `seed:verify`, and each SHALL run with the same behaviour as before this spec.
7. WHEN `npm test` runs, THE Unit_Suite SHALL run the files matching `src/**/*.test.ts` and SHALL run no file in `tests/property/` or `tests/e2e/`.
8. THE App SHALL depend only on Approved_Libraries.
9. IF a task needs a library that is not in the Approved_Libraries, THEN THE developer SHALL ask Dominic and SHALL add the library only after Dominic approves it.
10. THE `package.json` SHALL pin `next` to a 16.4.x release, and `react` 19.3.1, `tailwindcss` 4.3.5, `zod` 4.6.7, `@playwright/test` 1.65.1, `eslint` 10.16.0, `serwist` 9.6.0 and `@supabase/ssr` 0.12.7.
11. WHEN the App is first scaffolded, THE developer SHALL run `next build` and `npm run lint` with the Repository's TypeScript 7 and record whether each accepts TypeScript 7.
12. IF `next build` or `npm run lint` fails because of TypeScript 7, THEN THE developer SHALL replace TypeScript 7 with a TypeScript 5.x release for the whole Repository.
13. THE Repository SHALL depend on exactly one TypeScript version, and `npm run typecheck` SHALL run that version.
14. THE `vitest.config.ts` SHALL define the Unit_Suite and the Property_Suite as separate Vitest projects.
15. WHEN `npm run test:property` runs, THE Property_Suite SHALL run the same files with the same settings as before this spec.
16. WHEN `npm test` runs, THE Unit_Suite SHALL finish within 60 seconds.
17. THE developer SHALL load the `modern-web-guidance` skill before writing client side HTML, CSS or JavaScript, and THE App SHALL use a native browser feature in place of a package wherever the native feature meets the requirement.

### Requirement 2: Design system

**User Story:** As a visitor, I want Pavio to look warm, calm and consistent in light and dark mode, so that it feels like a page, not a feed.

#### Acceptance Criteria

1. THE App SHALL define every Design_Token as a CSS variable and SHALL expose the tokens to Tailwind CSS utility classes.
2. THE App SHALL give brand blue, brand terracotta, terracotta text and link on dark the same hex value in light and dark Theme_Mode.
3. THE App SHALL give each neutral token and each dot colour the light value in light Theme_Mode and the dark value in dark Theme_Mode, as listed in `design-system.md`.
4. THE App SHALL self host the fonts through `next/font`: Dongle for the wordmark only, Bricolage Grotesque for headings and Inter for body and interface text.
5. THE App SHALL load no font from a third party host at runtime.
6. THE App SHALL use shadcn/ui as the component base, initialised with `npx shadcn init`, with the shadcn theme variables mapped to the Design_Tokens.
7. THE Repository SHALL contain only the shadcn components that a screen in this spec uses.
8. THE App SHALL render cards with a 12px corner radius and buttons with a full pill radius.
9. THE Repository SHALL contain in `public/brand/` copies of the `light`, `dark`, `white` and `black` versions of the `primary`, `secondary`, `wordmark` and `icon` logo files from `branding/`.
10. THE App SHALL show the logo by rendering a logo file, using the `light` version on light backgrounds and the `dark` version on dark backgrounds.
11. WHEN a visitor first opens the App, THE App SHALL use the `system` Theme_Mode.
12. WHEN a visitor chooses a Theme_Mode with the theme control, THE App SHALL apply the chosen Theme_Mode and SHALL keep it on later visits from the same browser.
13. WHEN a page is first painted, THE App SHALL paint it in the stored or system Theme_Mode without first showing the other mode.
14. THE App SHALL store the chosen Theme_Mode in the Theme_Cookie and in no database column.
15. WHEN the server renders a page for a browser with a Theme_Cookie, THE App SHALL render the Theme_Mode from the Theme_Cookie in the server HTML.
16. THE App SHALL give body text a contrast ratio of at least 4.5:1 and interactive elements a contrast ratio of at least 3:1 against their background, in both light and dark Theme_Mode.
17. WHEN an interactive element receives keyboard focus, THE App SHALL show a focus ring in brand blue.
18. THE App SHALL give every touch target a size of at least 44 by 44 CSS pixels.
19. THE App SHALL lay out every screen of this spec for a 360 CSS pixel wide viewport first and SHALL keep it usable up to a 1440 CSS pixel wide viewport.
20. WHEN the server renders a page for a browser with no Theme_Cookie, THE App SHALL render the light Theme_Mode in the server HTML as a fixed default, independent of the operating system setting.
21. WHEN a page rendered without a Theme_Cookie is loaded, THE App SHALL apply the operating system Theme_Mode before first paint through an inline theme script that carries the CSP_Nonce, so that a browser set to dark shows no light frame.

### Requirement 3: Configuration and translations

**User Story:** As a Kenyan visitor, I want the whole interface in English or Swahili, so that I can use Pavio in the language I prefer.

#### Acceptance Criteria

1. THE Site_Config SHALL hold the product name, the tagline, the domain `pavio.world` and the brand colours.
2. THE App SHALL read the product name, tagline and brand colours from the Site_Config and SHALL contain no other copy of them in components.
3. THE Flags_Config SHALL define the boolean flags `stories`, `groups`, `chat`, `activity`, `mode2006` and `aiThemes`, each set to `false` in this spec.
4. THE String_Catalogue SHALL hold every interface string of this spec in English in `en.ts` and in Swahili in `sw.ts`, under flat quoted keys.
5. THE `en.ts` and `sw.ts` files SHALL contain exactly the same set of keys.
6. WHEN a component shows interface text, THE component SHALL obtain the text from the T_Helper.
7. WHEN the T_Helper is called with a key and an Interface_Language, THE T_Helper SHALL return the string for that key in that Interface_Language.
8. IF the T_Helper is called with a key that is missing from the String_Catalogue, THEN THE T_Helper SHALL return the key itself and THE type check SHALL report the unknown key at build time.
9. THE App SHALL show a language switcher on the Landing_Page, the sign in page, the Onboarding_Flow and the App_Shell.
10. WHILE the visitor is a Signed_Out_Visitor, THE App SHALL store the chosen Interface_Language in the Language_Cookie.
11. WHILE the visitor is a Signed_In_User with a Person_Profile, THE App SHALL store the chosen Interface_Language in the `preferred_language` column of the Person_Profile.
12. WHILE the visitor is a Signed_In_User with a Person_Profile, THE App SHALL show the interface in the `preferred_language` of the Person_Profile, read through `public.my_profiles()`.
13. WHILE the visitor is a Signed_Out_Visitor without a Language_Cookie, THE App SHALL show the interface in English.
14. WHEN the visitor changes the Interface_Language, THE App SHALL set the `lang` attribute of the page to the new Interface_Language.
15. THE pull request for this spec SHALL list every Swahili string of this spec next to its English string, for Dominic's review.
16. WHEN the Signed_In_User changes the Acting_Profile to a business profile, THE App SHALL keep showing the interface in the `preferred_language` of the Person_Profile.
17. WHILE the Acting_Profile is a business profile, THE App SHALL store a newly chosen Interface_Language in the `preferred_language` of the Person_Profile and in no business profile.
18. THE pull request for this spec SHALL need only Dominic's review of the Swahili strings before merge.
19. THE developer SHALL add to `docs/LEGAL.md` a pre launch item that a second native Swahili speaker checks every Swahili string before public launch.

### Requirement 4: Supabase connection

**User Story:** As Dominic, I want one correct way to talk to Supabase from the browser, the server and the admin path, so that Row Level Security always applies to user actions and the secret key cannot leak.

#### Acceptance Criteria

1. THE Browser_Client SHALL be created with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` only.
2. THE Server_Client SHALL be created from the session cookies of the current request, so that every query it makes runs as the `authenticated` role of the Signed_In_User or as the `anon` role.
3. THE Admin_Client SHALL read `SUPABASE_SECRET_KEY` and SHALL be importable only from server code, enforced by a `server-only` import guard.
4. THE Repository SHALL contain no reference to `SUPABASE_SECRET_KEY` outside `src/lib/supabase/admin.ts`, `supabase/seed/`, `.env.example` and documentation.
5. IF client component code imports the Admin_Client, THEN THE build SHALL fail.
6. THE App SHALL import the Admin_Client from no module in this spec.
7. WHEN a request matches a page, server action or route handler, THE Session_Refresh SHALL refresh the Supabase session and write the refreshed session cookies to the response.
8. THE Session_Refresh SHALL use the file name and export name that the installed Next.js version documents (`proxy.ts` exporting `proxy` in Next.js 16).
9. THE Session_Refresh SHALL skip static assets, the logo files, the Manifest and the Service_Worker script.
10. THE Browser_Client, Server_Client and Admin_Client SHALL be typed with the `Database` type from `src/lib/supabase/types.ts`.
11. WHEN a migration of this spec is applied, THE developer SHALL regenerate `src/lib/supabase/types.ts`.
12. THE App SHALL select profile columns by name from a shared column list that contains only the columns granted to `anon` and `authenticated` (`id, type, handle, display_name, bio, avatar_path, cover_path, city, country, dot_colour, theme, what_i_do, created_at, updated_at`).
13. IF the Session_Refresh logic runs on a request for a static asset, a logo file, the Manifest or the Service_Worker script, THEN THE Session_Refresh SHALL write no auth cookie on that response.

### Requirement 5: Sign in

**User Story:** As a visitor, I want to sign in with a magic link or with Google, so that I can use Pavio without a password.

#### Acceptance Criteria

1. THE App SHALL provide a sign in page with an email field and a button that sends a magic link through Supabase Auth.
2. WHEN a Signed_Out_Visitor submits a valid email address on the sign in page, THE App SHALL request a magic link from Supabase Auth and SHALL show a translated message telling the visitor to check their email.
3. IF a Signed_Out_Visitor submits a value that is not a valid email address, THEN THE App SHALL show a translated validation message and SHALL send no request to Supabase Auth.
4. WHEN Supabase Auth reports an error or a rate limit for a magic link request, THE App SHALL show the same translated check your email message as for a successful request.
5. WHERE the Google_Flag is `true`, THE sign in page SHALL show a Continue with Google button that starts the Supabase Auth Google sign in.
6. IF the Google_Flag is missing or has any value other than `true`, THEN THE sign in page SHALL hide the Continue with Google button.
7. THE App SHALL provide an auth callback route that exchanges the code from a magic link or Google sign in for a session.
8. WHEN the auth callback route completes for a Signed_In_User who is not an Onboarded_User, THE App SHALL redirect to the Onboarding_Flow.
9. WHEN the auth callback route completes for an Onboarded_User, THE App SHALL redirect to the App_Shell home screen or to the validated return path.
10. IF the auth callback route receives a missing, expired or invalid code, THEN THE App SHALL redirect to the sign in page with a translated message asking for a new link.
11. IF a return path given to the sign in page or the auth callback route is not a path on the App's own origin, THEN THE App SHALL ignore the return path and use the App_Shell home screen.
12. WHEN a Signed_In_User chooses sign out, THE App SHALL end the Supabase session, delete the Acting_Cookie and redirect to the Landing_Page.
13. WHEN a Signed_Out_Visitor requests a route in the `(app)` group, THE App SHALL redirect to the sign in page with the requested path as the return path.
14. WHEN a Signed_In_User who is not an Onboarded_User requests a route in the `(app)` group other than the Onboarding_Flow, THE App SHALL redirect to the Onboarding_Flow.
15. THE App SHALL serve every route in the `(public)` group, the Landing_Page, the sign in page, the Legal_Pages and the Offline_Page to Signed_Out_Visitors.
16. THE App SHALL read the Google_Flag only in server code.
17. THE `.env.example` file and the Vercel environment variable list in `docs/DEPLOYMENT.md` SHALL include `AUTH_GOOGLE_ENABLED`.

### Requirement 6: Onboarding and the Person_Profile

**User Story:** As a new user, I want to choose my handle, name, language and dot colour and confirm I am an adult, so that I get my own page on Pavio.

#### Acceptance Criteria

1. THE Onboarding_Flow SHALL collect a Handle, a display name, an Interface_Language and a Dot_Colour_Key, and SHALL show the Terms_Checkbox unticked with links to the Legal_Pages.
2. THE Onboarding_Flow SHALL pre select the current Interface_Language and the Dot_Colour_Key `terracotta`.
3. WHILE the Terms_Checkbox is unticked, THE Onboarding_Flow SHALL keep the create button disabled.
4. IF a create request reaches the server with the Terms_Checkbox unticked, THEN THE App SHALL reject the request and SHALL create no Person_Profile.
5. THE Onboarding_Flow SHALL collect no date of birth.
6. WHEN the Signed_In_User submits the Onboarding_Flow, THE App SHALL validate every field on the server with the same Zod schema used in the browser.
7. THE Handle validation SHALL accept exactly the values that match `^[a-z][a-z0-9_]{2,29}$`.
8. THE display name validation SHALL accept 1 to 80 characters after trimming.
9. WHEN the submitted values are valid, THE App SHALL create the Person_Profile through the Server_Client by inserting a `profiles` row with type `person` as the `authenticated` role, so that the existing insert policy `profiles_authenticated_insert` and the `profiles_before_write` trigger set `owner_user_id` from the session.
10. WHEN the submitted values are valid, THE App SHALL insert one Terms_Acceptances_Table row for the `terms` document and one for the `privacy` document, each with the current document version and keyed to the Signed_In_User, before the App inserts the Person_Profile.
11. IF the Signed_In_User has a Person_Profile and is not an Onboarded_User, THEN THE App SHALL keep the Signed_In_User in the Onboarding_Flow until both Terms_Acceptances_Table rows for the current versions are recorded.
12. IF the database rejects the Handle as reserved (`PT422 profile.handle_reserved`), THEN THE Onboarding_Flow SHALL show a translated handle not available message next to the Handle field.
13. IF the database rejects the Handle as already taken (unique violation on `profiles_handle_uq`), THEN THE Onboarding_Flow SHALL show the same translated handle not available message.
14. IF the database rejects the insert because the Signed_In_User already owns a Person_Profile (unique violation on `profiles_owner_user_uq`), THEN THE App SHALL redirect to the App_Shell home screen.
15. IF the database returns any other error, THEN THE Onboarding_Flow SHALL show a translated generic error message and SHALL show no database text.
16. THE Error_Map SHALL turn each database error code and message key used in this spec into a T_Helper key.
17. WHEN an Onboarded_User requests the Onboarding_Flow, THE App SHALL redirect to the App_Shell home screen.
18. IF the Terms_Acceptances_Table insert fails, THEN THE App SHALL insert no Person_Profile and SHALL show a translated generic error message.
19. IF Terms_Acceptances_Table rows for the current versions already exist for the Signed_In_User, THEN THE App SHALL treat the acceptance step as complete and SHALL continue with the Person_Profile insert without an error.
20. IF the Person_Profile insert fails after the Terms_Acceptances_Table rows are recorded, THEN THE App SHALL keep the recorded rows and SHALL let the Signed_In_User submit the Onboarding_Flow again.
21. THE App SHALL learn that a Handle is reserved or taken only from the error of the Person_Profile insert.
22. THE Onboarding_Flow SHALL create the Person_Profile and the Terms_Acceptances_Table rows through table inserts only and SHALL add no database function.
23. WHILE a Signed_In_User has a Person_Profile and lacks the current version Terms_Acceptances_Table row for `terms` or for `privacy`, THE Onboarding_Flow SHALL show a terms only step with the Terms_Checkbox and the links to the Legal_Pages in place of the profile form.
24. WHEN the Signed_In_User submits the terms only step with the Terms_Checkbox ticked, THE App SHALL insert the missing current version Terms_Acceptances_Table rows and SHALL insert no Person_Profile.

### Requirement 7: Terms acceptances table

**User Story:** As Dominic, I want a record of who accepted which version of the terms and when, so that Pavio meets legal checklist item 4.

#### Acceptance Criteria

1. THE Terms_Acceptances_Table SHALL store for each row: id, the `auth.users` id of the login, the document name, the document version and the acceptance timestamp.
2. THE Terms_Acceptances_Table SHALL accept only the document names `terms` and `privacy`.
3. THE Terms_Acceptances_Table SHALL set the user id from the session of the inserting login.
4. THE Terms_Acceptances_Table SHALL set the acceptance timestamp to the database time of the insert.
5. THE migration that creates the Terms_Acceptances_Table SHALL enable Row Level Security and SHALL create its policies in the same file, following `.kiro/steering/supabase.md`.
6. THE Database SHALL allow a Signed_In_User to read only the Terms_Acceptances_Table rows whose user id is the Signed_In_User.
7. THE Database SHALL allow a Signed_In_User to insert only Terms_Acceptances_Table rows whose user id is the Signed_In_User.
8. IF the `anon` role attempts to read or write the Terms_Acceptances_Table, THEN THE Database SHALL reject the request.
9. IF a Signed_In_User attempts to update or delete a Terms_Acceptances_Table row, THEN THE Database SHALL reject the request.
10. WHEN an `auth.users` row is deleted, THE Database SHALL delete the Terms_Acceptances_Table rows of that login.
11. THE Terms_Acceptances_Table SHALL have an index on the user id.
12. WHEN the Terms_Acceptances_Table migration is applied, THE security advisor SHALL show the Advisor_Baseline and no new warning.
13. THE Terms_Acceptances_Table SHALL hold at most one row for each combination of user id, document name and document version.
14. THE Terms_Acceptances_Table SHALL compare the document name case sensitively and SHALL accept only the exact lowercase values `terms` and `privacy`.
15. IF an insert supplies a document name that differs from `terms` or `privacy` in letter case, such as `Terms` or `TERMS`, THEN THE Database SHALL reject the insert.

### Requirement 8: Reserved handles for App routes

**User Story:** As Dominic, I want no user to claim a handle that collides with an App route, so that `pavio.world/<handle>` always reaches a profile page.

#### Acceptance Criteria

1. THE Reserved_Handles SHALL contain every top level route segment of the App that matches the Handle format `^[a-z][a-z0-9_]{2,29}$`.
2. WHERE a top level route segment does not match the Handle format (for example `sign-in`, which contains a hyphen, or `sw`, which has fewer than three characters), THE database Handle format check SHALL be the protection, and no Reserved_Handles row SHALL be required for that segment.
3. WHEN a top level route segment that matches the Handle format is missing from the Reserved_Handles, THE developer SHALL add the segment in a new migration and SHALL edit no applied migration.
4. THE pgTAP_Suite SHALL prove that inserting a profile with each newly reserved word fails with `PT422 profile.handle_reserved`.
5. THE Reserved_Handles SHALL contain `onboarding`, `offline` and `home`.
6. THE Reserved_Handles SHALL contain each root level name that Next.js or the PWA serves and that matches the Handle format: `manifest`, `robots`, `sitemap`, `icons` and `favicon`.
7. THE reserved handles migration SHALL take its final list from the route names settled in the design, and THE tasks SHALL schedule the migration after the design is approved.

### Requirement 9: Acting as

**User Story:** As a person who manages business pages, I want to choose which of my profiles I am acting as, so that every action is performed as the right profile.

#### Acceptance Criteria

1. THE Acting_As_Helper SHALL obtain the Managed_Profiles of the Signed_In_User by calling `public.my_profiles()` through the Server_Client.
2. WHEN the Acting_Cookie holds the id of a Managed_Profile, THE Acting_As_Helper SHALL return that Managed_Profile as the Acting_Profile.
3. IF the Acting_Cookie is missing, malformed or holds an id that is not a Managed_Profile, THEN THE Acting_As_Helper SHALL return the Person_Profile as the Acting_Profile.
4. THE Acting_As_Helper SHALL return as the Acting_Profile only a profile that `public.my_profiles()` returned for the current session.
5. THE App SHALL read the Acting_Profile only through the Acting_As_Helper on the server.
6. THE Acting_Cookie SHALL be HTTP only, `Secure` in production, `SameSite=Lax` and scoped to the App's path `/`.
7. THE Profile_Switcher SHALL list every Managed_Profile with its display name, Handle and type, and SHALL mark the Acting_Profile.
8. WHEN the Signed_In_User chooses a profile in the Profile_Switcher, THE App SHALL validate the chosen id on the server against `public.my_profiles()` before writing the Acting_Cookie.
9. IF the chosen id is not a Managed_Profile, THEN THE App SHALL leave the Acting_Cookie unchanged and SHALL show a translated generic error message.
10. WHILE the Signed_In_User has exactly one Managed_Profile, THE Profile_Switcher SHALL show the Acting_Profile without a list to choose from.

### Requirement 10: App shell and public pages

**User Story:** As a visitor, I want a clear landing page and, once signed in, a simple shell that shows who I am acting as, so that later features have a home.

#### Acceptance Criteria

1. THE Landing_Page SHALL show the primary logo file, the tagline from the Site_Config, a sign in button and the language switcher.
2. WHEN a Signed_In_User with a Person_Profile opens the Landing_Page, THE Landing_Page SHALL show a button to the App_Shell home screen in place of the sign in button.
3. THE App_Shell header SHALL show the Acting_Profile's display name and Handle, the Profile_Switcher, the language switcher, the theme control and a sign out control.
4. THE App_Shell SHALL show navigation placeholders for edit, circles, notifications and search, each marked as coming later and leading to no unbuilt feature.
5. THE App_Shell home screen SHALL show which profile the Signed_In_User is acting as and no other content.
6. THE Legal_Pages SHALL show a visible notice at the top that the text is a draft awaiting legal review.
7. THE Legal_Pages SHALL use the Operator_Placeholder for the operator name and address.
8. THE Legal_Pages SHALL state the minimum age of 18 and the contact `support@pavio.world`.
9. THE Legal_Pages SHALL be available in English and Swahili through the T_Helper.
10. WHEN a route does not exist, THE App SHALL show the Not_Found_Page with HTTP status 404.
11. THE App SHALL provide one shared not found response that later specs use for both a missing item and an item the viewer may not see, so that the two cases return the same status and the same page.
12. WHEN an unexpected error occurs while rendering a page, THE App SHALL show a translated friendly error page with a way back to the Landing_Page and SHALL show no error detail.

### Requirement 11: PWA

**User Story:** As a phone user, I want to install Pavio on my home screen, so that it opens like an app, without my private pages being stored on the device.

#### Acceptance Criteria

1. THE Manifest SHALL declare the product name from the Site_Config, a start URL, `display` set to `standalone`, theme and background colours from the Design_Tokens, and the 192 and 512 pixel icons from `branding/`.
2. THE App SHALL serve the Apple touch icon from `branding/` and the meta tags iPhone Safari needs to add the App to the home screen.
3. WHEN the App is opened in Chrome on Android over HTTPS, THE App SHALL meet Chrome's installability criteria.
4. THE Service_Worker SHALL be built with Serwist.
5. THE Service_Worker SHALL cache only static build assets, the logo and icon files, the fonts and the Offline_Page.
6. THE Service_Worker SHALL send every request for a route in the `(app)` group, the auth callback route, the sign in page and the Onboarding_Flow to the network and SHALL store no response from them.
7. THE Service_Worker SHALL send every request under `/api/` and every request to the Supabase URL to the network and SHALL store no response from them.
8. THE Service_Worker SHALL store no response for a URL that carries a Supabase Storage signed URL token.
9. IF a navigation request fails because the network is unavailable, THEN THE Service_Worker SHALL show the Offline_Page.
10. WHEN the Signed_In_User signs out, THE App SHALL leave no signed in page or API response in any Cache Storage cache.
11. WHEN the Service_Worker is first built, THE developer SHALL build the Service_Worker with `@serwist/turbopack` under the default Turbopack build.
12. IF `@serwist/turbopack` does not build and register the Service_Worker cleanly, THEN THE developer SHALL build the App with webpack (`next build --webpack`) and SHALL build the Service_Worker with `@serwist/next` 9.6.0.

### Requirement 12: Security baseline

**User Story:** As Dominic, I want safe defaults on every response and every input, so that the shell is secure before features are added.

#### Acceptance Criteria

1. THE App SHALL send a Content-Security-Policy header on every page response that allows scripts, styles, images, fonts and connections only from the App's own origin, the Supabase URL and any source named in the design.
2. THE Content-Security-Policy SHALL set `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'self'`.
3. THE App SHALL send `Strict-Transport-Security`, `Referrer-Policy: strict-origin-when-cross-origin` and `X-Content-Type-Options: nosniff` on every response.
4. THE production build SHALL publish no browser source maps.
5. THE App SHALL use no environment variable with the `NEXT_PUBLIC_` prefix other than `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL`.
6. WHEN a server action or route handler receives input, THE App SHALL validate the input with a Zod schema before using it.
7. IF input fails Zod validation, THEN THE App SHALL return a typed failure result with a translated message and SHALL perform no database write.
8. THE App SHALL render no user supplied content with `dangerouslySetInnerHTML`.
9. IF an unexpected error occurs in a server action or route handler, THEN THE App SHALL log the error without personal data or secrets and SHALL return a translated generic message.
10. THE App SHALL set only essential cookies: the Supabase session cookies, the Language_Cookie, the Acting_Cookie and the Theme_Cookie.
11. WHEN a page request reaches the Session_Refresh, THE Session_Refresh SHALL generate a new CSP_Nonce of at least 128 random bits and SHALL place it in the Content-Security-Policy `script-src` directive of that response.
12. THE Content-Security-Policy `script-src` directive SHALL allow inline scripts only through the CSP_Nonce and SHALL contain no `'unsafe-inline'` source.
13. THE App SHALL give every inline script it renders, including any theme script, the CSP_Nonce of the current request.
14. THE App SHALL render every page that carries the CSP_Nonce dynamically, including the Landing_Page and the Legal_Pages.

### Requirement 13: Dominic_Steps

**User Story:** As Dominic, I want exact instructions for the setup only I can do, so that I can complete it quickly and no credential is ever invented or exposed.

#### Acceptance Criteria

1. THE spec SHALL provide numbered steps for Dominic to create a Google OAuth client and enable the Google provider in Supabase Auth, including the exact redirect URI to register.
2. THE spec SHALL provide numbered steps for Dominic to set the Supabase Auth site URL and the redirect URLs for `http://localhost:3000` and `https://pavio.world`, and to review the magic link expiry and the Auth rate limits.
3. THE spec SHALL provide numbered steps for Dominic to set up Resend as the Supabase SMTP provider and to create the `support@pavio.world` mailbox.
4. THE spec SHALL provide numbered steps for Dominic to connect the Repository to Vercel and to set the environment variables listed in `docs/SECURITY.md`, without `SUPABASE_DB_URL`.
5. WHEN a task reaches a Dominic_Step, THE developer SHALL stop and ask Dominic to perform the step before continuing the task.
6. THE developer SHALL invent no credential, SHALL print no credential and SHALL edit no `.env` or `.env.local` file.
7. THE developer SHALL deploy nothing to production.

### Requirement 14: Tests and checks

**User Story:** As Dominic, I want each part of the shell proven by tests, so that later specs build on something that works.

#### Acceptance Criteria

1. THE Unit_Suite SHALL test that the T_Helper returns the right string for a key in each Interface_Language.
2. THE Unit_Suite SHALL test that `en.ts` and `sw.ts` contain the same set of keys and that no value is empty.
3. THE Unit_Suite SHALL test that the Acting_As_Helper returns the Person_Profile when the Acting_Cookie holds an id that is not a Managed_Profile (a forged cookie), when the Acting_Cookie is malformed and when the Acting_Cookie is missing.
4. FOR ALL Acting_Cookie values and all sets of Managed_Profiles, THE Acting_As_Helper SHALL return a profile that is in the set of Managed_Profiles (invariant, tested with fast-check in the Unit_Suite).
5. FOR ALL strings, THE Handle validation SHALL accept the string if and only if the string matches `^[a-z][a-z0-9_]{2,29}$` (model based test with fast-check in the Unit_Suite).
6. THE Unit_Suite SHALL test the Theme_Mode helper and the Interface_Language helper, including an unknown stored value falling back to `system` and to `en`.
7. THE pgTAP_Suite SHALL contain a file for the Terms_Acceptances_Table that proves Requirement 7 criteria 5 to 10, including that a Signed_In_User cannot read or insert another login's rows and that `anon` cannot read or write any row.
8. THE pgTAP_Suite file for Terms_Acceptances_Table SHALL run inside a transaction that ends with `rollback`.
9. THE E2E_Suite SHALL test that the Landing_Page loads in English and in Swahili.
10. THE E2E_Suite SHALL test that a Signed_Out_Visitor who opens a route in the `(app)` group is redirected to the sign in page.
11. THE E2E_Suite SHALL test that the sign in page renders its email field and send button.
12. THE E2E_Suite SHALL test that, after the Service_Worker is active, a response for a route in the `(app)` group is absent from every Cache Storage cache.
13. WHERE an end to end magic link test is added, THE E2E_Suite SHALL use a seeded demo login and SHALL expose no secret in the test code, the logs or the reports.
14. WHEN a task of this spec is completed, THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`, the pgTAP files the task touched and the security and performance advisors, and each SHALL pass.
15. THE developer SHALL not run the Property_Suite as a check for this spec.

### Requirement 15: Documentation

**User Story:** As a future agent session, I want the docs to describe the app that now exists, so that I can resume without guessing.

#### Acceptance Criteria

1. WHEN the spec is complete, THE `AGENTS.md` commands table SHALL list `dev`, `build`, `start`, `lint`, `test` and `test:e2e`, and SHALL no longer say the app is not scaffolded.
2. WHEN a spec task is completed, THE developer SHALL add an entry to `DEVLOG.md` and SHALL update `PROGRESS.md` with the current task, what changed, blockers and the next step.
3. WHEN the spec is complete, THE `docs/ARCHITECTURE.md` current state section SHALL describe the App, the clients, the Session_Refresh and the Service_Worker rules.
4. WHEN the Terms_Acceptances_Table is created, THE `docs/DATABASE.md` file SHALL list the Terms_Acceptances_Table and any newly reserved handles.
5. WHERE this spec changes cookies, headers, environment variables or deployment steps, THE `docs/SECURITY.md` and `docs/DEPLOYMENT.md` files SHALL describe the change.
6. THE spec SHALL record each meaningful technical choice in a new decision record in `docs/decisions/`, numbered from 005, including the session handling approach and the Content-Security-Policy approach.
7. THE decision record `docs/decisions/005` SHALL record the per request CSP_Nonce approach for the Content-Security-Policy and the accepted loss of static rendering for the Landing_Page and the Legal_Pages.
8. WHEN the TypeScript 7 check of Requirement 1 criterion 11 and the Serwist integration of Requirement 11 criteria 11 and 12 are settled, THE developer SHALL record the TypeScript version kept and the Serwist integration used, with the reason, in a decision record.

### Requirement 16: Reviews and pull request

**User Story:** As Dominic, I want the shell reviewed and delivered as one readable pull request, so that I can review and merge it with confidence.

#### Acceptance Criteria

1. WHEN all other tasks are complete, THE developer SHALL run the `privacy-reviewer` agent on sign in, the clients, the cookies, the Acting_As_Helper and the Terms_Acceptances_Table.
2. WHEN all other tasks are complete, THE developer SHALL run the `security-reviewer` agent on the whole App, including the CSP_Nonce Content-Security-Policy.
3. WHEN all other tasks are complete, THE developer SHALL run the `design-reviewer` agent with screenshots of the Landing_Page, the sign in page, the Onboarding_Flow and the App_Shell in light and dark Theme_Mode at a 360 CSS pixel and a 1440 CSS pixel viewport width.
4. IF a reviewer reports a Critical or High finding, THEN THE developer SHALL fix the finding and re run that reviewer before opening the pull request.
5. THE developer SHALL commit with atomic Conventional Commits staged by path on the branch `spec/01-app-foundation`, as `.kiro/steering/git.md` describes.
6. WHEN the reviews pass, THE developer SHALL push the branch and open a pull request titled `Spec 01: App foundation` with the headings Summary, Spec, Tasks completed, Database changes, Tests, Reviews and Notes, and the Swahili string list from Requirement 3.
7. WHEN the pull request is open, THE developer SHALL stop and ask Dominic to review and merge it.
8. WHEN the developer has fixed a Critical or High finding, THE developer SHALL re run only the reviewer that reported the finding before opening the pull request.

## Out of scope

Profile pages, business creation, relationships, circles, view as, search, vouches, content, notifications, stories, demo account buttons, 2006 mode, AI themes, account deletion and data export, image uploads, and the property based tests of Spec 00. The navigation placeholders in the App_Shell lead to none of these.


## Resolved decisions

Dominic answered every open question before the design.

- **OQ-1. Versions.** Pin `next` 16.4.x and the other versions checked on npm (Requirement 1.10). The first task tests TypeScript 7 with `next build` and ESLint; if either fails, the whole Repository moves to TypeScript 5.x, with exactly one version (1.11 to 1.13). Serwist tries `@serwist/turbopack` first and falls back to `next build --webpack` with `@serwist/next` (11.11, 11.12). Both outcomes go in a decision record (15.8).
- **OQ-2. Session helper.** `@supabase/ssr` approved.
- **OQ-3. Other libraries.** Approved: shadcn/ui dependencies (Radix primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`), `server-only`, `eslint` with `eslint-config-next`. No `next-themes`. Anything else needs Dominic first (Glossary Approved_Libraries, 1.8, 1.9).
- **OQ-4. First Person_Profile.** Confirmed: a direct insert into `public.profiles` as `authenticated`, through `profiles_authenticated_insert` and `profiles_before_write` (6.9).
- **OQ-5. Profile and terms acceptance.** Two ordered inserts: acceptances first, keyed to the user, then the profile. A retry tolerates existing acceptance rows; no new function, so the Advisor_Baseline stays at 27 `authenticated` warnings (6.10, 6.11, 6.18 to 6.20, 6.22, 7.13).
- **OQ-6. Handle check.** Rely on the insert error and show a translated message; no new function (6.12, 6.13, 6.21).
- **OQ-7. Language storage.** The Interface_Language lives on the Person_Profile only; acting as a business does not change it (3.11, 3.12, 3.16, 3.17).
- **OQ-8. Content-Security-Policy.** Per request nonce generated in the Session_Refresh, no `'unsafe-inline'` for scripts, static rendering of landing and legal pages given up. Recorded as decision 005 and checked by the security-reviewer (12.11 to 12.14, 15.7, 16.2).
- **OQ-9. Swahili review.** Dominic (C2 speaker) reviews alone and the pull request waits for nobody else. A second native speaker checks before public launch, tracked in `docs/LEGAL.md` (3.15, 3.18, 3.19).
- **OQ-10. Google button.** Shown only when the server only variable `AUTH_GOOGLE_ENABLED` is `true`; added to `.env.example` and the Vercel env list (5.5, 5.6, 5.16, 5.17).
- **OQ-11. Reserved handles.** Add `onboarding`, `offline`, `home`, `manifest`, `robots`, `sitemap`, `icons` and `favicon`; `sw` and hyphenated routes fail the Handle format and need no row. The final list comes from the design's routes, in a migration after the design (8.2, 8.5 to 8.7).
- **OQ-12. Test runs.** Vitest projects split the Unit_Suite from the Property_Suite; `npm test` runs unit tests only and finishes within 60 seconds; `npm run test:property` behaves as before (1.7, 1.14 to 1.16).
- **OQ-13. Theme storage.** Theme_Mode lives in the Theme_Cookie only, with no database column, so the server renders the right theme with no flash; any theme script carries the CSP_Nonce (2.13 to 2.15, 12.10, 12.13).
- **OQ-14. Session_Refresh on skipped paths.** Second guard: if the refresh logic runs on a static asset, logo, Manifest or Service_Worker path anyway, it writes no auth cookie (4.13).
- **OQ-15. Theme with no Theme_Cookie.** The server renders light as a fixed default regardless of the OS setting; the nonce carrying inline theme script applies the system preference before first paint (not after hydration), which keeps the OQ-13 no flash goal for dark preference users (2.20, 2.21).
- **OQ-16. Document name case.** The check is case sensitive: only lowercase `terms` and `privacy` are accepted; `Terms` and `TERMS` are rejected (7.14, 7.15).
- **OQ-17. Profile without current acceptances.** A user with a Person_Profile but a missing current acceptance row sees a terms only step, which records just the missing rows (6.23, 6.24).
- **OQ-18. Re running reviewers.** After fixing a Critical or High finding, only the reviewer that reported it is re run before the pull request (16.8).
