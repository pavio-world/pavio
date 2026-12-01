import { z } from "zod";
import { displayNameSchema } from "@/features/onboarding/schema";

export const parseTags = (raw: string): string[] => [
  ...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean)),
];

const tagsSchema = z
  .string()
  .transform(parseTags)
  .pipe(z.array(z.string().min(1).max(40)).max(20));

export const personSchema = z.object({
  displayName: displayNameSchema,
  bio: z.string().trim().max(1000).transform((v) => (v === "" ? null : v)),
  tags: tagsSchema,
});
export type PersonInput = z.infer<typeof personSchema>;
