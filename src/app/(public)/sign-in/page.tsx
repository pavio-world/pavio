import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SignInForm } from "@/features/auth/sign-in-form";
import { isSafeReturnPath } from "@/features/auth/schema";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const lang = await getInterfaceLanguage();
  // Read on the server only, so the flag never reaches the client bundle.
  const googleEnabled = process.env.AUTH_GOOGLE_ENABLED === "true";
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 p-4">
      <div className="flex flex-wrap justify-between gap-2">
        <LanguageSwitcher lang={lang} />
        <ThemeToggle lang={lang} />
      </div>
      <Logo />
      <h1 className="font-heading text-2xl">{t("auth.title", lang)}</h1>
      {error === "link_expired" && (
        <p role="alert" className="rounded-card bg-surface-subtle p-3 text-sm">
          {t("auth.linkExpired", lang)}
        </p>
      )}
      <SignInForm lang={lang} next={isSafeReturnPath(next) ? next : undefined} googleEnabled={googleEnabled} />
    </main>
  );
}
