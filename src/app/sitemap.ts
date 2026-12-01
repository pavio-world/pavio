import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? `https://${site.domain}`;

// Public routes only. Profile pages join this list in a later spec.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/terms", "/privacy"].map((path) => ({ url: `${siteUrl}${path}` }));
}
