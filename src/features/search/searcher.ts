import type { getActingContext } from "@/features/acting-as/helper";
import { uuidSchema } from "@/lib/validation";

type Ctx = Awaited<ReturnType<typeof getActingContext>>;

export function searcherIdOf(ctx: Ctx): string | null {
  if (!ctx) return null;
  const parsed = uuidSchema.safeParse(ctx.acting.profileId);
  return parsed.success ? parsed.data : null;
}
