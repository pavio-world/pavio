// Update expiry presets. The Database counts the expiry from created_at; the App only names a preset.
export const EXPIRY_PRESETS = ["24h", "3d", "1w", "2w", "none"] as const;
export type ExpiryPreset = (typeof EXPIRY_PRESETS)[number];
export type ExpiresIn = Exclude<ExpiryPreset, "none">;

const HOUR = 3_600_000;

// Used by tests and labels only; the Database holds the real intervals.
export const PRESET_MS: Record<ExpiresIn, number> = {
  "24h": 24 * HOUR,
  "3d": 72 * HOUR,
  "1w": 168 * HOUR,
  "2w": 336 * HOUR,
};

// The details.expires_in value the Database accepts; "none" means leave the key out.
export function expiresInOf(p: ExpiryPreset): ExpiresIn | undefined {
  return p === "none" ? undefined : p;
}

export type TimeLeft =
  | { kind: "none" }
  | { kind: "left"; days: number; hours: number }
  | { kind: "expired" };

// Whole hours (rounded up) below 48 hours, whole days from 48 hours.
export function timeLeft(expiresAt: string | null, now: string): TimeLeft {
  if (expiresAt === null) return { kind: "none" };
  const ms = Date.parse(expiresAt) - Date.parse(now);
  if (!(ms > 0)) return { kind: "expired" };
  const hours = Math.ceil(ms / HOUR);
  if (hours < 48) return { kind: "left", days: 0, hours };
  return { kind: "left", days: Math.floor(ms / (24 * HOUR)), hours: 0 };
}
