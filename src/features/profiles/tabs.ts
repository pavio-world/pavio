export const TAB_KEYS = ["about", "gallery", "vouches", "blog"] as const;
export type TabKey = (typeof TAB_KEYS)[number];

// Any query value resolves to a valid tab; an unknown or repeated value gives `about`.
export function parseTab(v: string | string[] | undefined): TabKey {
  return typeof v === "string" && (TAB_KEYS as readonly string[]).includes(v) ? (v as TabKey) : "about";
}

export const parseAll = (v: string | string[] | undefined): boolean => v === "1";

// Section keys each tab renders (about has its own panel).
export const TAB_SECTIONS: Record<TabKey, readonly string[]> = {
  about: [],
  gallery: ["gallery"],
  vouches: ["top8", "received"],
  blog: ["writing"],
};
