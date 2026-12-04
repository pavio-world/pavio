import type { Metadata } from "next";
import { site } from "@/config/site";
import { t, type Lang } from "@/lib/i18n";

export const OG_IMAGE = { url: "/brand/og.jpg", width: 1200, height: 630 } as const;

export const tagline = (lang: Lang): string =>
  lang === "en" ? site.tagline : t("landing.tagline", lang).replace(/\.$/, "");

type Input = {
  /** Page name. Shown as "<title> · Pavio". Omit for the home page, which uses the full tagline title. */
  title?: string;
  description?: string;
  path: string;
  lang: Lang;
  robots?: Metadata["robots"];
};

// Open Graph and Twitter replace the layout's values as a whole, so every page sets all of its tags here.
export function pageMetadata({ title, description, path, lang, robots }: Input): Metadata {
  const full = title ? `${title} · ${site.name}` : `${site.name} · ${tagline(lang)}`;
  const text = description ?? t("meta.description", lang);
  return {
    title: { absolute: full },
    description: text,
    robots,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: site.name, title: full, description: text, url: path, images: [OG_IMAGE], locale: lang === "sw" ? "sw_KE" : "en_KE" },
    twitter: { card: "summary_large_image", title: full, description: text, images: [OG_IMAGE.url] },
  };
}
