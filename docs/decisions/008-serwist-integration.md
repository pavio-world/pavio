# 008 Serwist integration
## Context
Spec 01 needs a service worker for the PWA. Serwist offers `@serwist/turbopack` (a route handler that bundles the worker with esbuild) and `@serwist/next` (a webpack plugin that writes `public/sw.js`). The Turbopack package was tried first, with `serwist` 9.6.0, `@serwist/turbopack` 9.6.0 and `esbuild` 0.28.2 on Next.js 16.4.6.
## Decision
Use `@serwist/turbopack`. `withSerwist` wraps `next.config.ts`, `src/app/sw.ts` holds the worker (precache only for now), `src/app/serwist/[path]/route.ts` serves it with `createSerwistRoute`, and `SerwistProvider` in the root layout registers `/serwist/sw.js`. `npm run build` passes with no change to the `build` script. A production server returns the worker with status 200 and a JavaScript content type, and in headless Chromium `navigator.serviceWorker.ready` resolves with scope `/` (`tests/e2e/sw-cache.spec.ts`). The webpack fallback was not needed.
## Consequences
- The service worker adds one top-level route segment, `serwist`. It joins the reserved handle list in task 14 and the `proxy.ts` matcher exclusion and `isAssetPath` in task 6.2. With the webpack fallback the segment would have been `sw` from `public/sw.js`, which fails the handle format, so no word would have been needed.
- `esbuild` 0.28.2 is a direct dependency, because the route bundles the worker at build time.
- The route also prerenders `/serwist/sw.js.map`. Task 15 should confirm the security headers cover it.
