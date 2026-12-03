export const LIMITS = {
  uploadBytes: Math.floor(3.5 * 1024 * 1024),
  maxPixels: 40_000_000,
} as const;

export type ImageKind = "gallery" | "status" | "writing" | "story";

/** Longest edge in pixels after resizing. */
export function targetEdge(kind: ImageKind): 2048 | 1600 {
  return kind === "writing" ? 1600 : 2048;
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
  b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

/** Decides the type from the signature bytes only; names and declared types are never read. */
export function sniffImage(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, PNG)) return "png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "webp";
  return null;
}

/** `<profile>/<kind>/<uuid>.webp`; the name is never taken from the upload. */
export function newObjectName(profileId: string, kind: ImageKind): string {
  return `${profileId}/${kind}/${crypto.randomUUID()}.webp`;
}
