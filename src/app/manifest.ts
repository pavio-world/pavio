import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// Colours match --color-brand-blue and --color-canvas in globals.css (light theme).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    start_url: "/",
    display: "standalone",
    theme_color: site.colours.blue,
    background_color: "#faf7f2",
    icons: [
      { src: "/icons/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
