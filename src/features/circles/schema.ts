import { z } from "zod";

export const privateNameSchema = z.string().trim().min(1).max(50);
export const memberLabelSchema = z.string().trim().min(1).max(50);

// The label is required only while the switch is on; with it off the stored label is kept untouched.
export const saveLabelSchema = z.discriminatedUnion("show", [
  z.object({ show: z.literal(true), label: memberLabelSchema }),
  z.object({ show: z.literal(false) }),
]);
