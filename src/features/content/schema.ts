import { z } from "zod";
import { uuidSchema } from "@/lib/validation";

// Code points, the same unit as Postgres char_length.
const points = (s: string) => Array.from(s).length;

// \r\n to \n, strip control characters (keeping \n only for text), trim.
const CONTROL_LINE = /[\p{Cc}]/gu;
const CONTROL_TEXT = /[^\P{Cc}\n]/gu;
const norm = (s: string, re: RegExp) => s.replace(/\r\n/g, "\n").replace(re, "").trim();

/** A single line: no control characters, trimmed, 1..max code points. */
export const cleanLine = (max: number) =>
  z
    .string()
    .transform((s) => norm(s, CONTROL_LINE))
    .refine((s) => points(s) >= 1 && points(s) <= max);

/** Multi line text: keeps \n, no other control characters, trimmed, 1..max code points. */
export const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => norm(s, CONTROL_TEXT))
    .refine((s) => points(s) >= 1 && points(s) <= max);

// Optional field: empty or missing becomes null; otherwise the inner schema applies.
const optional = <T extends z.ZodType>(inner: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), inner.nullable());

const graphemes = (s: string) => Array.from(new Intl.Segmenter().segment(s));
export const emojiSchema = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => graphemes(s).length === 1 && /\p{Extended_Pictographic}/u.test(s));

export const idSchema = uuidSchema;
export const EXPIRY_VALUES = ["24h", "3d", "1w", "2w", "none"] as const;

export const audienceSchema = z.enum(["public", "connections", "circles"]);
const circleIdsSchema = z
  .array(uuidSchema)
  .min(1)
  .refine((a) => new Set(a).size === a.length);

// circleIds is required only for "circles"; for the others unknown keys are stripped.
export const withAudience = <S extends z.ZodRawShape>(shape: S) =>
  z.discriminatedUnion("audience", [
    z.object({ ...shape, audience: z.literal("public") }),
    z.object({ ...shape, audience: z.literal("connections") }),
    z.object({ ...shape, audience: z.literal("circles"), circleIds: circleIdsSchema }),
  ]);

export const postSchema = z.object({
  title: cleanLine(200),
  body: cleanText(50_000),
});

export const photoSchema = withAudience({ caption: optional(cleanText(500)) });

export const updateSchema = withAudience({
  text: cleanLine(100),
  emoji: optional(emojiSchema),
  place: optional(cleanLine(80)),
  expiresIn: z.enum(EXPIRY_VALUES),
});

// FormData readers: known keys only, so extra fields are ignored.
export const readPostForm = (fd: FormData): unknown => ({
  title: fd.get("title"),
  body: fd.get("body"),
});

export const readPhotoForm = (fd: FormData): unknown => ({
  caption: fd.get("caption"),
  audience: fd.get("audience"),
  circleIds: fd.getAll("circleIds"),
});

export const readUpdateForm = (fd: FormData): unknown => ({
  text: fd.get("text"),
  emoji: fd.get("emoji"),
  place: fd.get("place"),
  audience: fd.get("audience"),
  circleIds: fd.getAll("circleIds"),
  expiresIn: fd.get("expiresIn"),
});
