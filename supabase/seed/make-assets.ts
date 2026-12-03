/**
 * Draws the invented demo images in `assets/` (flat gradients and simple shapes, no people, no EXIF).
 * Run with `npx tsx supabase/seed/make-assets.ts`. The output is committed, so the seed does not need it.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

interface Art {
  readonly file: string;
  readonly from: string;
  readonly to: string;
  readonly shapes: string;
}

const W = 1200;
const H = 800;

const ARTS: readonly Art[] = [
  // A bowl of porridge in the morning sun.
  { file: "breakfast-cover.webp", from: "#ffe3a3", to: "#f4a259", shapes: `<circle cx="900" cy="200" r="110" fill="#fff4d6"/><ellipse cx="600" cy="520" rx="300" ry="90" fill="#8c4a2f"/><ellipse cx="600" cy="480" rx="270" ry="70" fill="#f6e6c8"/><circle cx="560" cy="470" r="22" fill="#b5532a"/><circle cx="640" cy="485" r="18" fill="#5c8a4d"/>` },
  // Sea and sunset for the coast status.
  { file: "coast-update.webp", from: "#ffb88c", to: "#2a7f9e", shapes: `<circle cx="600" cy="360" r="120" fill="#fff0c9"/><rect y="440" width="${W}" height="360" fill="#1f6f8b"/><rect y="520" width="${W}" height="6" fill="#9fd3e0"/><rect y="600" width="${W}" height="6" fill="#9fd3e0"/>` },
  // Market stalls with crates of fruit.
  { file: "market-public.webp", from: "#d8f0c2", to: "#6fb36a", shapes: `<polygon points="150,300 600,160 1050,300" fill="#c8452f"/><rect x="200" y="480" width="800" height="200" fill="#8c5a36"/><circle cx="330" cy="460" r="42" fill="#f08a24"/><circle cx="450" cy="460" r="42" fill="#e5483b"/><circle cx="570" cy="460" r="42" fill="#f2c230"/><circle cx="690" cy="460" r="42" fill="#7bb661"/><circle cx="810" cy="460" r="42" fill="#e5483b"/>` },
  // Basket of vegetables from the Saturday market.
  { file: "market-breakfast.webp", from: "#fde7c8", to: "#e0a458", shapes: `<ellipse cx="600" cy="560" rx="320" ry="120" fill="#7a4b2a"/><circle cx="470" cy="450" r="60" fill="#d64541"/><circle cx="610" cy="420" r="70" fill="#f0a830"/><circle cx="740" cy="460" r="55" fill="#5f9d4b"/><circle cx="540" cy="500" r="45" fill="#7bb661"/>` },
  // A table with candles and plates at night.
  { file: "cabal-dinner.webp", from: "#2b2140", to: "#5b3a6e", shapes: `<ellipse cx="600" cy="600" rx="480" ry="110" fill="#3a2a2a"/><ellipse cx="400" cy="560" rx="110" ry="30" fill="#eee3d1"/><ellipse cx="800" cy="560" rx="110" ry="30" fill="#eee3d1"/><rect x="585" y="400" width="30" height="160" fill="#f6ecd6"/><ellipse cx="600" cy="380" rx="18" ry="34" fill="#ffc447"/>` },
];

const svg = (a: Art): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.from}"/><stop offset="1" stop-color="${a.to}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${a.shapes}</svg>`;

await mkdir(new URL("./assets/", import.meta.url), { recursive: true });
for (const a of ARTS) {
  // sharp drops metadata by default, so the files carry no EXIF.
  const bytes = await sharp(Buffer.from(svg(a))).webp({ quality: 80 }).toBuffer();
  await writeFile(new URL(`./assets/${a.file}`, import.meta.url), bytes);
  console.log(a.file, bytes.length);
}
