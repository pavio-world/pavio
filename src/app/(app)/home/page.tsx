import Link from "next/link";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { SearchBox } from "@/features/search/search-box";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
export default async function HomePage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  return (
    <main className="p-4">
      <h1 className="font-heading text-2xl">{t("home.title", lang)}</h1>
      <div className="mt-3">
        <SearchBox compact lang={lang} />
      </div>
      <p className="mt-2">
        {t("switcher.label", lang)}: <strong>{ctx.acting.displayName}</strong> @{ctx.acting.handle}
      </p>
      <p className="mt-4">
        <Link href="/business/new" className="inline-flex min-h-11 items-center text-brand-blue underline">
          {t("home.newBusiness", lang)}
        </Link>
      </p>
    </main>
  );
}
