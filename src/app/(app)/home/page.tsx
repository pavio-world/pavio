import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
export default async function HomePage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  return (
    <main className="p-4">
      <h1 className="font-heading text-2xl">{t("home.title", lang)}</h1>
      <p className="mt-2">
        {t("switcher.label", lang)}: <strong>{ctx.acting.displayName}</strong> @{ctx.acting.handle}
      </p>
    </main>
  );
}
