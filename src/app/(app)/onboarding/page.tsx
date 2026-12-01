import { redirect } from "next/navigation";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { isSafeReturnPath } from "@/features/auth/schema";
import { OnboardingForm, TermsOnlyForm } from "@/features/onboarding/onboarding-form";
import { getOnboardingState } from "@/features/onboarding/queries";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, lang, state] = await Promise.all([searchParams, getInterfaceLanguage(), getOnboardingState()]);
  const safeNext = isSafeReturnPath(next) ? next : undefined;
  if (state === "onboarded") redirect("/home");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col gap-6 p-4">
      <LanguageSwitcher lang={lang} />
      <Logo />
      <h1 className="font-heading text-2xl">
        {t(state === "needsTerms" ? "onboarding.termsTitle" : "onboarding.title", lang)}
      </h1>
      {state === "needsTerms" ? (
        <TermsOnlyForm lang={lang} next={safeNext} />
      ) : (
        <OnboardingForm lang={lang} next={safeNext} />
      )}
    </main>
  );
}
