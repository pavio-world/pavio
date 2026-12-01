import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";

export type StringKey = keyof typeof en;
export type Lang = "en" | "sw";

export const LANGUAGE_COOKIE = "pavio_lang";

const catalogues: Record<Lang, Record<StringKey, string>> = { en, sw };

export function t(key: StringKey, lang: Lang): string {
  return catalogues[lang][key] ?? key;
}

export function parseLanguage(raw: string | null | undefined): Lang {
  return raw === "sw" ? "sw" : "en";
}

// Server only. shortcut: cookie only, task 9.1 adds the signed-in preferred_language branch.
export async function getInterfaceLanguage(): Promise<Lang> {
  const { cookies } = await import("next/headers");
  return parseLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
}
