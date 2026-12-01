import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { getInterfaceLanguage } from "@/lib/i18n/server";

// Public chrome: language and theme controls on every signed-out page.
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const lang = await getInterfaceLanguage();
  return (
    <>
      <div className="mx-auto flex w-full max-w-3xl flex-wrap justify-between gap-2 p-4">
        <LanguageSwitcher lang={lang} />
        <ThemeToggle lang={lang} />
      </div>
      {children}
    </>
  );
}
