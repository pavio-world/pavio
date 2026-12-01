import { z } from "zod";

export const emailSchema = z.string().trim().pipe(z.email());

// Only same-origin paths. Browsers strip tab, CR and LF inside URLs and treat "\\" as "/", so
// reject control characters and backslashes anywhere, then check the parsed origin did not change.
export function isSafeReturnPath(p: unknown): p is string {
  if (typeof p !== "string" || !p.startsWith("/") || p.startsWith("//")) return false;
  if (/[\\\u0000-\u001f\u007f]/.test(p)) return false;
  try {
    return new URL(p, "http://x.invalid").origin === "http://x.invalid";
  } catch {
    return false;
  }
}
