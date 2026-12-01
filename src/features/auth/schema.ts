import { z } from "zod";

export const emailSchema = z.string().trim().pipe(z.email());

// Only same-origin paths: one leading "/", never "//" or "/\" (both can leave the site).
export function isSafeReturnPath(p: unknown): p is string {
  return (
    typeof p === "string" &&
    p.startsWith("/") &&
    !p.startsWith("//") &&
    !p.startsWith("/\\")
  );
}
