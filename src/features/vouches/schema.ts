import { z } from "zod";
import { uuidSchema } from "@/lib/validation";

export const BODY_MAX = 500;

// Code points, the same unit as Postgres char_length.
export const countPoints = (s: string) => Array.from(s).length;

// \r\n to \n, strip control characters except \n (this also removes lone \r and tabs), trim.
export const normaliseBody = (s: string) =>
  s.replace(/\r\n/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim();

export const bodySchema = z
  .string()
  .transform(normaliseBody)
  .refine((s) => countPoints(s) >= 1 && countPoints(s) <= BODY_MAX);

export const audienceSchema = z.enum(["public", "connections", "circles"]);

// circleIds is required only for "circles"; for the others unknown keys are stripped.
export const vouchInputSchema = z.discriminatedUnion("audience", [
  z.object({ audience: z.literal("public"), body: bodySchema }),
  z.object({ audience: z.literal("connections"), body: bodySchema }),
  z.object({
    audience: z.literal("circles"),
    body: bodySchema,
    circleIds: z
      .array(uuidSchema)
      .min(1)
      .refine((a) => new Set(a).size === a.length),
  }),
]);

export const createVouchSchema = z.object({ subjectId: uuidSchema }).and(vouchInputSchema);
export const updateVouchSchema = z.object({ vouchId: uuidSchema }).and(vouchInputSchema);

export const top8ListSchema = z
  .array(uuidSchema)
  .max(8)
  .refine((a) => new Set(a).size === a.length);

export const top8OpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.enum(["feature", "unfeature", "up", "down"]), vouchId: uuidSchema }),
  z.object({ op: z.literal("swap"), outId: uuidSchema, inId: uuidSchema }),
]);
export type Top8Op = z.infer<typeof top8OpSchema>;

export const hideSchema = z.object({ vouchId: uuidSchema, hidden: z.boolean() });
export const deleteSchema = z.object({ vouchId: uuidSchema });

// Reads a FormData the same way on the client (counter) and the server.
export function readVouchForm(fd: FormData): unknown {
  return {
    audience: fd.get("audience"),
    body: fd.get("body"),
    circleIds: fd.getAll("circleIds"),
  };
}
