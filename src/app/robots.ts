import type { MetadataRoute } from "next";
import { siteUrl } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/home", "/onboarding", "/sign-in"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
