import { uuidSchema } from "@/lib/validation";
import type { SimulatedViewer, ViewerOption } from "./types";

const STRANGER: SimulatedViewer = { kind: "stranger" };

/** Turns the raw `viewer` parameter into a viewer taken from the owner's own options, never from the raw string. */
export function resolveViewer(
  raw: unknown,
  options: readonly ViewerOption[],
): { viewer: SimulatedViewer; invalid: boolean } {
  if (raw === undefined || raw === "")
    return { viewer: STRANGER, invalid: false };
  if (typeof raw !== "string" || !uuidSchema.safeParse(raw).success)
    return { viewer: STRANGER, invalid: true };
  const id = raw.toLowerCase();
  const match = options.find((o) => o.profileId.toLowerCase() === id);
  return match
    ? { viewer: match, invalid: false }
    : { viewer: STRANGER, invalid: true };
}

/** The stand in viewer id for `view_as`: null for a stranger. */
export function simulatedViewerId(viewer: SimulatedViewer): string | null {
  return viewer.kind === "stranger" ? null : viewer.profileId;
}
