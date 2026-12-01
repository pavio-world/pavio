import { LANGUAGE_COOKIE, parseLanguage, type Lang } from "./index";

// Server only. Signed in with a person profile: its preferred_language (even while acting as a business). Otherwise the cookie.
export async function getInterfaceLanguage(): Promise<Lang> {
  const { cookies } = await import("next/headers");
  const hasSession = (await cookies()).getAll().some((c) => c.name.startsWith("sb-"));
  if (hasSession) {
    const { getManagedProfiles } = await import("@/features/acting-as/helper");
    const person = (await getManagedProfiles()).find((m) => m.role === "person");
    if (person) return parseLanguage(person.preferredLanguage);
  }
  return parseLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
}
