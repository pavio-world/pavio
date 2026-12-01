# 005: Content Security Policy with a per request nonce

Date: 1 December 2026

## Context

Pavio renders user content, so a script injection must not run. A Content Security Policy that allows `'unsafe-inline'` for scripts gives no protection against that. Next.js needs inline scripts for hydration and the theme no flash script. A nonce lets exactly those scripts run. A nonce has to be new for every response, so a page that carries one cannot be built ahead of time and served as a static file.

## Decision

`src/proxy.ts` makes a fresh nonce for every request and builds the policy with `buildCsp` in `src/lib/security/headers.ts`. The nonce goes to Next.js in the request headers, and the policy goes on every page response and redirect. Production `script-src` is `'self'`, the nonce and `'strict-dynamic'`, with no `'unsafe-inline'` and no `'unsafe-eval'`. Development adds `'unsafe-eval'` and style `'unsafe-inline'` for hot reload. The static headers (HSTS, Referrer-Policy, `nosniff`, Permissions-Policy) are also set in `next.config.ts`, so asset responses such as `/serwist/sw.js.map` carry them.

## Consequences

- The landing page and the legal pages are rendered on each request, not served as static files. This loss of static rendering is accepted. The build lists every page as dynamic.
- `next/image` adds an inline style that the policy blocks, so the logo is a plain `img`.
- Any new inline script needs the nonce. A Playwright test checks that every inline script has it and that the console shows no violations on `/`, `/sign-in` and `/terms`.
- Assets that skip the proxy get the static headers but no CSP.
