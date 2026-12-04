/**
 * Draws the 1200x630 share image (public/brand/og.jpg): the Nairobi sunset, the Pavio logo and the tagline.
 * Run with `npx tsx scripts/make-og-image.ts`. The tagline comes from src/config/site.ts.
 */
import sharp from "sharp";
import { site } from "../src/config/site";

const W = 1200;
const H = 630;
const shade = Buffer.from(
  `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#140c3c" stop-opacity="0.15"/><stop offset="1" stop-color="#140c3c" stop-opacity="0.75"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <text x="72" y="${H - 72}" font-family="Outfit, Helvetica, Arial, sans-serif" font-size="64" font-weight="700" fill="#ffffff">${site.tagline}</text></svg>`,
);
const logo = await sharp("public/brand/pavio-white-secondary.png").resize({ width: 420 }).toBuffer();
await sharp("public/brand/landing/background-wide.webp")
  .resize(W, H, { fit: "cover", position: "centre" })
  .composite([{ input: shade }, { input: logo, left: 72, top: 72 }])
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile("public/brand/og.jpg");
