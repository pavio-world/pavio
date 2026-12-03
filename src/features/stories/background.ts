// Literal class strings so Tailwind sees them; colours are design-system hexes and
// stay the same in light and dark mode. Never an inline style (CSP).
export const BACKGROUND_NAMES = ["paper", "ink", "dawn", "dusk", "moss", "clay"] as const;
export type BackgroundName = (typeof BACKGROUND_NAMES)[number];

export const DEFAULT_BACKGROUND: BackgroundName = "paper";

export const BACKGROUND_CLASSES: Record<BackgroundName, string> = {
  paper: "bg-[#FAF7F2] text-[#1C1A17]",
  ink: "bg-[#151413] text-[#F4EFE6]",
  dawn: "bg-[#FBF1DC] text-[#85550E]",
  dusk: "bg-[#2850F0] text-[#FFFFFF]",
  moss: "bg-[#E5F2EA] text-[#1D633E]",
  clay: "bg-[#A83F2B] text-[#FFFFFF]",
};

export const isBackgroundName = (v: unknown): v is BackgroundName =>
  typeof v === "string" && (BACKGROUND_NAMES as readonly string[]).includes(v);

/** Class for a stored value; anything unknown gets the default. */
export const backgroundClassOf = (v: unknown): string =>
  BACKGROUND_CLASSES[isBackgroundName(v) ? v : DEFAULT_BACKGROUND];
