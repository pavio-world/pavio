import { z } from "zod";
import { DOT_COLOURS, displayNameSchema, handleSchema } from "@/features/onboarding/schema";

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v));

export const businessSchema = z.object({
  handle: handleSchema,
  displayName: displayNameSchema,
  category: optionalText(80),
  city: optionalText(80),
  bio: optionalText(1000),
  dotColour: z.enum(DOT_COLOURS),
});
export type BusinessInput = z.infer<typeof businessSchema>;
