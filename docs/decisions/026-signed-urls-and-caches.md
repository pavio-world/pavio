# 026: Signed URLs and caches
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 6, 13)
## Context
Gallery photos and Update photos live in `private-media`. A viewer sees one only through a signed URL. A cache that keeps the image or the URL beyond its lifetime would keep a private photo readable after access ends.
## Decision
1. **Signed URLs last 300 seconds**, made with the viewer's own session through `createSignedUrls`. A lifetime check showed 299 s remaining on a fresh URL, so the 300 s setting works as designed. A path the viewer may not read maps to `null` and shows a neutral placeholder. There is no admin fallback.
2. **Sign only displayed rows.** `pathsToSign(rows)` takes the rows being shown and returns the `image_path` of `gallery` and `status` rows only. A prefetch request has no rows, so nothing is signed. In View as, the owner's session signs only the rows `view_as` returned for the simulated viewer.
3. **Pages are `private, no-store`:** `/[handle]`, `/view-as`, `/gallery`, `/edit`, and `/p/<id>`.
4. **No `/_next/image` for private files.** The optimiser caches by URL, which would outlive the signed URL. Private images use `unoptimized` or a plain `<img loading="lazy" decoding="async">`. The silence test fails a `<Image` without `unoptimized` in `features/content`.
5. **Service worker.** `network-only.ts` already returns true for the Supabase host, any `/object/sign/` path and any `token` query. Every runtime rule in `sw.ts` is `NetworkOnly`.
6. **Files upload with `cacheControl: "60"`**, so a browser or CDN keeps one for at most 1 minute.
7. **One file per photo.** No thumbnail file, because the storage read policy matches `image_path` only.
## Consequences
- A viewer who loses access can still load a photo for up to the signed URL lifetime plus the cache time: 300 s + 60 s = about 6 minutes. This is the accepted window.
- Galleries with many large photos load full size files. Upgrade to Supabase image transforms on signed URLs if galleries grow.
- `createSignedUrl` may be called only in `storage.ts`; the silence test enforces it.
