import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  // Uploads are at most 3.5 MB plus multipart overhead; Vercel's request body limit is about 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Asset responses skip the proxy, so they get the static headers here (the CSP needs a nonce, so it stays in the proxy).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries(securityHeaders()).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};

export default withSerwist(nextConfig);
