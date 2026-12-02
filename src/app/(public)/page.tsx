import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getOnboardingInfo } from "@/features/onboarding/queries";
import { SearchBox } from "@/features/search/search-box";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export default async function LandingPage() {
  const info = await getOnboardingInfo();
  // A signed-in user never sees the landing page (Req 10.2, 5.15).
  if (info.userId) redirect(info.state === "onboarded" ? "/home" : "/onboarding");
  const lang = await getInterfaceLanguage();
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-sm flex-col items-center justify-center gap-6 p-4 text-center">
      <Logo variant="secondary" className="w-64" />
      <h1 className="font-heading text-2xl">{t("landing.tagline", lang)}</h1>
      <div className="w-full text-left">
        <SearchBox compact lang={lang} />
      </div>
      <Button asChild size="lg">
        <Link href="/sign-in">{t("landing.signIn", lang)}</Link>
      </Button>
    </main>
  );
}
