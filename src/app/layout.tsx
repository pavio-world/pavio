import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { site } from "@/config/site";
import { OG_IMAGE } from "@/lib/seo";
import { Dongle, Outfit } from "next/font/google";
import type { ReactNode } from "react";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { parseThemeMode, THEME_COOKIE, THEME_SCRIPT } from "@/features/theme/theme";
import "./globals.css";

// next/font/google downloads at build time and serves from our own origin.
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const dongle = Dongle({ subsets: ["latin"], weight: "700", variable: "--font-dongle", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(`https://${site.domain}`),
  title: { default: `${site.name} · ${site.tagline}`, template: `%s · ${site.name}` },
  description: "A personal page for you, your work and the people you connect with. Find people and businesses by what they do.",
  openGraph: { type: "website", siteName: site.name, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: site.colours.blue };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const mode = parseThemeMode((await cookies()).get(THEME_COOKIE)?.value);
  const lang = await getInterfaceLanguage();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const dark = mode === "dark" ? " dark" : "";
  return (
    // suppressHydrationWarning: the theme script may add "dark" before React hydrates.
    <html lang={lang} className={`${outfit.variable} ${dongle.variable}${dark}`} suppressHydrationWarning>
      <head>
        {/* eslint-disable-next-line react/no-danger -- constant script string from theme.ts, no user content */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
      </body>
    </html>
  );
}
