import { HANDLE_REGEX } from "@/features/onboarding/schema";

/** Lowercases a raw handle and returns it only when it matches the handle pattern. */
export function normaliseHandle(raw: string): string | null {
  const handle = raw.toLowerCase();
  return HANDLE_REGEX.test(handle) ? handle : null;
}
