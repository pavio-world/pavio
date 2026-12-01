import { createSerwistRoute } from "@serwist/turbopack";
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    // /offline is the only page the worker precaches. A new revision per build refreshes it.
    additionalPrecacheEntries: [
      { url: "/offline", revision: process.env.VERCEL_GIT_COMMIT_SHA ?? crypto.randomUUID() },
    ],
    esbuildOptions: {
      define: {
        "process.env.NEXT_PUBLIC_SUPABASE_URL": JSON.stringify(
          process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
        ),
      },
    },
  });
