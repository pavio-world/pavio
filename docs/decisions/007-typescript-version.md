# 007 TypeScript version

## Context

The repository started on TypeScript 7.0.2. Spec 01 added Next.js 16.4.6 and ESLint 10.16.0 with `eslint-config-next` 16.4.6. `npm run typecheck` and `npm run build` pass under TypeScript 7.0.2. `npm run lint` fails before it reads any file, because the `typescript-eslint` 8.74.0 package that `eslint-config-next` depends on checks the TypeScript version at load time:

```
Error: typescript-eslint does not support TS 7.0.
Please see https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0 to run typescript-eslint using the TS 6 API.
```

Requirement 1.13 allows one TypeScript version for the whole repository.

## Decision

Pin `typescript` to 5.9.3 (exact) in `devDependencies`. `npx tsc -v` prints 5.9.3, and `typecheck`, `build` and `lint` all pass on it. Running TypeScript 7 for the compiler and a second version for ESLint was rejected because it breaks the one version rule.

## Consequences

- No TypeScript 7 only features or speed gains for now.
- When `typescript-eslint` supports TypeScript 7 (tracked in typescript-eslint issue 10940), revisit this decision and try moving the whole repository back to 7.x.
- `next build` adds `allowJs` and `.next/dev/types/**/*.ts` to `tsconfig.json`; they are kept.
