// Pure Top 8 list logic. Lists are ordered vouch ids. No function mutates its input.

export const TOP8_MAX = 8;
export type Top8Refusal = "full" | "duplicate" | "not_featured";
export type Top8Result = { ok: true; ids: string[] } | { ok: false; refusal: Top8Refusal };

const ok = (ids: string[]): Top8Result => ({ ok: true, ids });
const refuse = (refusal: Top8Refusal): Top8Result => ({ ok: false, refusal });

/** At most 8 ids and no duplicates. A duplicate is reported before a length problem. */
export function validateList(ids: readonly string[]): Top8Result {
  if (new Set(ids).size !== ids.length) return refuse("duplicate");
  if (ids.length > TOP8_MAX) return refuse("full");
  return ok([...ids]);
}

/** Append. Refuses `duplicate` if present, `full` at 8. */
export function feature(ids: readonly string[], id: string): Top8Result {
  if (ids.includes(id)) return refuse("duplicate");
  if (ids.length >= TOP8_MAX) return refuse("full");
  return ok([...ids, id]);
}

/** Idempotent: an absent id returns the list unchanged. */
export function unfeature(ids: readonly string[], id: string): Top8Result {
  return ok(ids.filter((x) => x !== id));
}

function move(ids: readonly string[], id: string, by: -1 | 1): Top8Result {
  const i = ids.indexOf(id);
  if (i < 0) return refuse("not_featured");
  const j = i + by;
  const out = [...ids];
  if (j < 0 || j >= out.length) return ok(out);
  [out[i], out[j]] = [out[j], out[i]];
  return ok(out);
}

/** First position: unchanged. Absent: `not_featured`. */
export const moveUp = (ids: readonly string[], id: string): Top8Result => move(ids, id, -1);

/** Last position: unchanged. Absent: `not_featured`. */
export const moveDown = (ids: readonly string[], id: string): Top8Result => move(ids, id, 1);

/** `inId` takes `outId`'s index. */
export function swap(ids: readonly string[], outId: string, inId: string): Top8Result {
  const i = ids.indexOf(outId);
  if (i < 0) return refuse("not_featured");
  if (ids.includes(inId)) return refuse("duplicate");
  const out = [...ids];
  out[i] = inId;
  return ok(out);
}
