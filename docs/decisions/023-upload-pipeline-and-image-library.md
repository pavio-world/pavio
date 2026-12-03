# 023: Upload pipeline and image library
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 4, 5, 8)
## Context
Photos, Update photos and Post covers need one upload path that strips EXIF, bounds size and cannot be fooled by a file name. Two platform limits shape it. Next.js server actions accept 1 MB by default. A Vercel function accepts a request body of about 4.5 MB. A phone photo is often 5 to 10 MB. The buckets allow 10 MiB (`private-media`) and 5 MiB (`public-media`).
## Decision
1. **Library: `sharp`**, added to `package.json` as a direct dependency (`^0.35.6`, the version Next.js already resolves as an optional dependency). It runs on the server only. The pipeline calls `.rotate()`, `.resize({ fit: "inside", withoutEnlargement: true })` and `.webp({ quality: 82 })` and never `keepMetadata`, so the output has no EXIF, GPS or ICC data. `limitInputPixels` is 40,000,000.
2. **Client downscale first.** The browser decodes with `createImageBitmap`, draws on a canvas at the target edge and exports WebP (JPEG as fallback). This keeps the upload under the platform limit. The server never trusts it and processes every file again.
3. **Upload limit 3.5 MB per file**, checked in the browser and on the server. The buckets keep their 10 MiB and 5 MiB limits. No migration.
4. **Server action body limit 4 MB** (`experimental.serverActions.bodySizeLimit: "4mb"` in `next.config.ts`), above the 3.5 MB file plus form fields and below the Vercel body limit.
5. **Type is decided by bytes**, not by file name or the browser's `type`: JPEG, PNG or WebP signatures only. HEIC is not accepted.
6. **Target edge:** 2048 px for Photos and Update photos, 1600 px for covers. Object names are `<profile id>/<kind>/<uuid>.webp`; the name is never taken from the upload.
### Measured numbers
- `sharp` and its `@img` binaries install at 27M in total on macOS.
- Gzipped first load JS per route, before and after the spec:

| Route | Before | After |
|---|---|---|
| `/[handle]` | 181,255 B | 184,503 B |
| `/write` | n/a | 186,548 B |
| `/gallery` | n/a | 186,880 B |
| `/p/[id]` | n/a | 179,484 B |
| `/vouches/new` (reference) | 217,090 B | 217,090 B |

- `/[handle]` grew by 3,248 B (the photo tile dialog and the tab bar). The new routes are all smaller than `/vouches/new`.
- `sharp` is absent from every client chunk (a search of `.next/static` finds nothing).
### Confirmed config key
`experimental.serverActions.bodySizeLimit` is the Next 16 key: it is declared in `node_modules/next/dist/server/config-shared.d.ts` (`serverActions?: { bodySizeLimit?: SizeLimit }`) and `next.config.ts` type checks with it.
## Consequences
- **Still to confirm:** the Vercel request body limit on the real deployment (about 4.5 MB is the documented figure). If it is lower than 4 MB, lower the upload limit and the action body limit together.
- The Linux x64 `@img` install on Vercel is not measured here (27M is the macOS figure). It must be checked against the 250 MB function limit at the first deploy.
- A file that is still over 3.5 MB after the browser downscale is refused with a translated message. A browser without canvas WebP export falls back to JPEG.
- A crash between the file upload and the row insert leaves an unreferenced file. `removeUnreferenced` removes it on the owner's next content action. It covers `private-media` gallery and status files and `public-media` writing covers (files older than one hour that no row references), and reads up to 2,000 files per folder in pages of 100.
