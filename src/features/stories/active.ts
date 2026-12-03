/** A story is active only while `expiresAt` is strictly after `now`. Anything unparsable is inactive. */
export function isStoryActive(
  expiresAt: string | null | undefined,
  now: string | Date,
): boolean {
  if (!expiresAt) return false;
  const expires = Date.parse(expiresAt);
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  return Number.isFinite(expires) && Number.isFinite(current) && expires > current;
}
