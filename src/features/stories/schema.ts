import { z } from "zod";
import { cleanText, withAudience } from "@/features/content/schema";
import { BACKGROUND_NAMES } from "./background";

export { BACKGROUND_NAMES };

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));

const detailsShape = {
  // Text is 1 to 280 code points after trim; blank means no text.
  text: z.preprocess(blankToNull, cleanText(280).nullable()),
  background: z.preprocess(blankToNull, z.enum(BACKGROUND_NAMES).nullable()),
};

/** `hasPhoto` comes from the action, which sees the file; a story needs a photo or text. */
export const storySchema = (hasPhoto: boolean) =>
  withAudience(detailsShape).refine((v) => hasPhoto || v.text !== null);

export type StoryInput = z.infer<ReturnType<typeof storySchema>>;

export const readStoryForm = (fd: FormData): unknown => ({
  text: fd.get("text"),
  background: fd.get("background"),
  audience: fd.get("audience"),
  circleIds: fd.getAll("circleIds"),
});
