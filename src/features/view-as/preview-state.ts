import type { StringKey } from "@/lib/i18n";
import { groupRows } from "./group-rows";
import type { PreviewState, SimulatedViewer, ViewAsRow } from "./types";

export type PreviewInput =
  | { viewer: SimulatedViewer; errorKey: StringKey }
  | { viewer: SimulatedViewer; rows: readonly ViewAsRow[] };

// The screen draws from this state and nothing else.
export function previewState(input: PreviewInput): PreviewState {
  if ("errorKey" in input) {
    return { kind: "error", messageKey: input.errorKey, viewer: input.viewer };
  }
  const groups = groupRows(input.rows);
  if (input.rows.length === 0) return { kind: "empty", viewer: input.viewer, groups };
  return { kind: input.viewer.kind, viewer: input.viewer, groups };
}
