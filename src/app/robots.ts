import type { MetadataRoute } from "next";
import { siteUrl } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/home", "/onboarding", "/sign-in", "/connections", "/circles", "/business", "/edit", "/view-as", "/search$", "/search?", "/search/", "/vouches$", "/vouches?", "/vouches/", "/write$", "/write?", "/write/", "/gallery$", "/gallery?", "/gallery/", "/notifications$", "/notifications?", "/notifications/", "/*/stories"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
