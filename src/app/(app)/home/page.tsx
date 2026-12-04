import Link from "next/link";
import { redirect } from "next/navigation";
import { InitialsAvatar } from "@/components/initials-avatar";
import { getActingContext } from "@/features/acting-as/helper";
import { getHomeData } from "@/features/home/queries";
import { SearchBox } from "@/features/search/search-box";
import { lookupRenderer } from "@/features/view-as/registry";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

// shortcut: the greeting uses Nairobi time until a person's time zone is stored.
function greeting(now: Date): StringKey {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Nairobi" }).format(now));
  return hour < 12 ? "home.greeting.morning" : hour < 17 ? "home.greeting.afternoon" : "home.greeting.evening";
}

const card = "rounded-3xl p-4 glass";

export default async function HomePage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const { people, updates, media, photos } = await getHomeData(ctx.acting.profileId);
  const now = new Date();
  const circle = "flex w-16 shrink-0 flex-col items-center gap-1 text-xs";

  return (
    <main data-bare className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-3">
      <div className="py-6 text-white drop-shadow-md">
        <h1>
          {t(greeting(now), lang)}, {ctx.acting.displayName.split(" ")[0]}
        </h1>
        <p>{t("home.subtitle", lang)}</p>
      </div>

      <section className={card}>
        <div className="flex items-center justify-between gap-2">
          <h2>{t("home.connections", lang)}</h2>
          <Link href="/connections" prefetch={false} className="inline-flex min-h-11 items-center text-sm text-brand-blue dark:text-link-on-dark">
            {t("profile.tab.seeAll", lang)}
          </Link>
        </div>
        <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">
          <li>
            <Link href="/home/story" prefetch={false} className={circle}>
              <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-surface-subtle text-2xl text-brand-blue">+</span>
              {t("home.addStory", lang)}
            </Link>
          </li>
          {people.map((p) => (
            <li key={p.id}>
              <Link href={`/${p.handle}`} prefetch={false} className={circle}>
                <InitialsAvatar src={photos.get(p.id)} name={p.displayName} colour={p.dotColour} className="size-14" />
                <span className="w-full truncate text-center">{p.displayName.split(" ")[0]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2>{t("home.updates", lang)}</h2>
        {updates.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("home.noUpdates", lang)}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-3">
            {updates.map(({ owner, row }) => (
              <li key={row.item_id}>
                <Link href={`/${owner.handle}`} prefetch={false} className="inline-flex min-h-11 items-center gap-2 font-medium">
                  <InitialsAvatar src={photos.get(owner.id)} name={owner.displayName} colour={owner.dotColour} />
                  {owner.displayName}
                </Link>
                {lookupRenderer(row.section, row.content_type)({
                  row,
                  lang,
                  authorName: owner.displayName,
                  subjectName: null,
                  author: owner,
                  subject: null,
                  imageUrl: media.get(row.item_id) ?? null,
                  now: now.toISOString(),
                })}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={card}>
        <SearchBox compact lang={lang} />
      </div>
    </main>
  );
}
