import { z } from "zod";
import type { Database } from "@/lib/supabase/types";

type DotColour = Database["public"]["Enums"]["dot_colour"];

// Same list as the database enum; the satisfies check fails the build if it drifts.
export const DOT_COLOURS = ["terracotta", "cherry", "mustard", "jade", "lagoon", "violet"] as const satisfies readonly DotColour[];

export const HANDLE_REGEX = /^[a-z][a-z0-9_]{2,29}$/;

export const handleSchema = z.string().regex(HANDLE_REGEX);
export const displayNameSchema = z.string().trim().min(1).max(80);

export const onboardingSchema = z.object({
  handle: handleSchema,
  displayName: displayNameSchema,
  language: z.enum(["en", "sw"]),
  dotColour: z.enum(DOT_COLOURS),
  terms: z.literal(true),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
