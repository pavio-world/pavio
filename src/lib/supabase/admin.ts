import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Bypasses RLS. Only this file may read the secret key.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
