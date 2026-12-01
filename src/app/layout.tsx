import { SerwistProvider } from "@serwist/turbopack/react";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// next/font/google downloads at build time and serves from our own origin.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${bricolage.variable}`}>
      <body>
        <SerwistProvider swUrl="/serwist/sw.js">{children}</SerwistProvider>
      </body>
    </html>
  );
}
