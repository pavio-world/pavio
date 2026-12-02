import "server-only";
import { createClient } from "@/lib/supabase/server";

/** True only when the session claims carry a non empty string `sub`. */
export function isSignedIn(claims: { sub?: unknown } | null | undefined): boolean {
  return typeof claims?.sub === "string" && claims.sub.length > 0;
}

/** Reads the signed in state from the session claims; one auth call, no data access. */
export async function readSignedIn(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return isSignedIn(data?.claims);
}
