import { site } from "@/config/site";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

const SECTIONS = {
  terms: ["age", "content", "takedown", "changes"],
  privacy: ["data", "visibility", "storyViews", "partners", "location", "rights", "cookies"],
} as const;

export async function LegalPage({ doc }: { doc: keyof typeof SECTIONS }) {
  const lang = await getInterfaceLanguage();
  const version = doc === "terms" ? site.legal.termsVersion : site.legal.privacyVersion;
  const k = (s: string) => `legal.${doc}.${s}` as StringKey;
  return (
    <main className="mx-auto w-full max-w-2xl p-4">
      <p role="note" className="mb-4 rounded-card bg-[#FBF1DC] p-3 text-sm text-[#85550E]">
        {t("legal.draftNotice", lang)}
      </p>
      <h1 className="font-heading text-3xl">{t(k("title"), lang)}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("legal.versionLabel", lang)}: {version}
      </p>
      <p className="mt-2 text-sm">
        {t("legal.operatorLabel", lang)}: {t("legal.operatorValue", lang)}
      </p>
      {SECTIONS[doc].map((s) => (
        <section key={s} className="mt-6">
          <h2 className="font-heading text-xl">{t(k(`${s}Heading`), lang)}</h2>
          <p className="mt-1">{t(k(`${s}Body`), lang)}</p>
        </section>
      ))}
      <p className="mt-8">
        {t("legal.contactLabel", lang)}:{" "}
        <a className="underline" href={`mailto:${t("legal.contactValue", lang)}`}>
          {t("legal.contactValue", lang)}
        </a>
      </p>
    </main>
  );
}
