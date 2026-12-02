import type { Database } from "@/lib/supabase/types";

type GeneratedRow =
  Database["public"]["Functions"]["search_directory"]["Returns"][number];

// The generator marks these columns as non null, but the function returns null for them.
export type SearchRow = Omit<
  GeneratedRow,
  "bio" | "avatar_path" | "category" | "city" | "country"
> & {
  bio: string | null;
  avatar_path: string | null;
  category: string | null;
  city: string | null;
  country: string | null;
};
