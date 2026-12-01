export const ACTING_COOKIE = "pavio_acting";

export type Managed = {
  profileId: string;
  type: "person" | "business";
  handle: string;
  displayName: string;
  role: string;
  preferredLanguage: string;
};

// Pure. The result is always a member of `managed`; a forged or malformed cookie falls back to the person.
export function pickActingProfile(managed: Managed[], cookieValue: string | undefined): Managed {
  const person = managed.find((m) => m.role === "person");
  const chosen = cookieValue ? managed.find((m) => m.profileId === cookieValue) : undefined;
  return chosen ?? person ?? managed[0];
}

// Server only. Lists exactly what my_profiles() returns for this session (RLS and acts_as apply).
export async function getManagedProfiles(): Promise<Managed[]> {
  const { createClient } = await import("@/lib/supabase/server");
  const { data, error } = await (await createClient()).rpc("my_profiles");
  if (error || !data) return [];
  return data.map((r) => ({
    profileId: r.profile_id,
    type: r.type,
    handle: r.handle,
    displayName: r.display_name,
    role: r.role,
    preferredLanguage: r.preferred_language,
  }));
}

// Server only. Null when signed out or when the login has no profile yet.
export async function getActingContext(): Promise<{ managed: Managed[]; acting: Managed } | null> {
  const managed = await getManagedProfiles();
  if (managed.length === 0) return null;
  const { cookies } = await import("next/headers");
  const acting = pickActingProfile(managed, (await cookies()).get(ACTING_COOKIE)?.value);
  return { managed, acting };
}
