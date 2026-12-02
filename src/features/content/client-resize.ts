import { LIMITS, targetEdge, type ImageKind } from "./image";

export type ResizeResult = { ok: true; file: Blob } | { ok: false; reason: "badImage" | "tooLarge" };

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((res) => c.toBlob(res, type, q));

/**
 * Browser downscale to the target edge. Optimisation only: the server validates and
 * re-encodes everything again. Re-encoding through a canvas also drops EXIF.
 */
export async function downscaleImage(file: File, kind: ImageKind): Promise<ResizeResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, reason: "badImage" };
  }
  const edge = targetEdge(kind);
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let blob = await toBlob(canvas, "image/webp", 0.82);
  // Browsers without WebP export silently return PNG; use JPEG then.
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.85);
  if (!blob) return { ok: false, reason: "badImage" };
  if (blob.size > LIMITS.uploadBytes) return { ok: false, reason: "tooLarge" };
  return { ok: true, file: blob };
}
