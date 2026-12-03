import "server-only";

import sharp from "sharp";
import { LIMITS } from "./image";

export type ProcessedImage = { data: Buffer; width: number; height: number };

/** Thrown for any file that cannot be decoded or is too large in pixels; callers show the bad image message. */
export class BadImageError extends Error {
  constructor() {
    super("bad image");
    this.name = "BadImageError";
  }
}

/** Applies EXIF orientation, fits inside `maxEdge`, re-encodes to WebP. sharp keeps no metadata unless asked. */
export async function processImage(
  bytes: Uint8Array,
  opts: { maxEdge: number },
): Promise<ProcessedImage> {
  try {
    const { data, info } = await sharp(bytes, { limitInputPixels: LIMITS.maxPixels, failOn: "error" })
      .rotate()
      .resize({ width: opts.maxEdge, height: opts.maxEdge, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch (error) {
    // Name only: messages can carry file details.
    console.error("image processing failed:", error instanceof Error ? error.name : "unknown");
    throw new BadImageError();
  }
}
