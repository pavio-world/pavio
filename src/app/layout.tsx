import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { site } from "@/config/site";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { parseThemeMode, THEME_COOKIE, THEME_SCRIPT } from "@/features/theme/theme";
import "./globals.css";

// next/font/google downloads at build time and serves from our own origin.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  title: site.name,
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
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
    <html lang={lang} className={`${inter.variable} ${bricolage.variable}${dark}`} suppressHydrationWarning>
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
