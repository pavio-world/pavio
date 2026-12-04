import { t, type Lang } from "@/lib/i18n";

type Props = { bio: string | null; whatIDo: readonly string[]; lang: Lang; business?: boolean };

export function AboutPanel({ bio, whatIDo, lang, business = false }: Props) {
  if (!bio && whatIDo.length === 0) {
    return <p className="mt-4 text-sm text-muted-foreground">{t("profile.tab.empty", lang)}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <h2>{t(business ? "profile.aboutBusiness" : "profile.aboutMe", lang)}</h2>
      {bio && <p className="whitespace-pre-line break-words">{bio}</p>}
      {whatIDo.length > 0 && (
        <section aria-labelledby="what-i-do">
          <h2 id="what-i-do" className="mb-2 font-heading text-lg">{t(business ? "profile.whatWeOffer" : "profile.whatIDo", lang)}</h2>
          <ul className="flex flex-wrap gap-2">
            {whatIDo.map((tag) => (
              <li key={tag} className="rounded-pill border px-3 py-1 break-all">{tag}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
