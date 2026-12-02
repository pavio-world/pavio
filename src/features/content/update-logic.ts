// Which files to delete when an Update is replaced or cleared. Pure.
// previous: image path of the Update being replaced (null when none or no photo).
export function planUpdateSave(
  previous: string | null,
  next: string | null,
): { deleteAfterSuccess: string[]; deleteOnFailure: string[] } {
  return {
    deleteAfterSuccess: previous && previous !== next ? [previous] : [],
    deleteOnFailure: next ? [next] : [],
  };
}

export function planUpdateClear(previous: string | null): { deleteAfterSuccess: string[] } {
  return { deleteAfterSuccess: previous ? [previous] : [] };
}
