import Link from "next/link";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { CreateCircleForm } from "@/features/circles/circle-forms";
import { circleHref } from "@/features/circles/href";
import { listCircles } from "@/features/circles/queries";
import { getRelationshipCounts } from "@/features/profiles/queries";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

const row = "flex min-h-11 flex-wrap items-center gap-3 rounded-xl border bg-card p-3";

export default async function CirclesPage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const { profileId, type } = ctx.acting;
  const [all, counts] = await Promise.all([
    listCircles(profileId),
    type === "business" ? getRelationshipCounts(profileId) : null,
  ]);
  const allFollowers = all.find((c) => c.is_all_followers);
  const others = all.filter((c) => !c.is_all_followers);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4">
      <h1 className="font-heading text-2xl">{t("circles.title", lang)}</h1>
      <p className="text-sm text-muted-foreground">{t("circles.nothingToShare", lang)}</p>
      <ul className="flex flex-col gap-2">
        {allFollowers && counts && (
          <li>
            <Link href={circleHref(allFollowers.id)} className={row}>
              <strong className="flex-1">{t("circles.allFollowers", lang)}</strong>
              <span className="rounded-pill border px-2 text-sm">{t("circles.builtIn", lang)}</span>
              <span className="text-sm text-muted-foreground">
                {t("circles.followersCount", lang)}: {counts.followers}
              </span>
            </Link>
          </li>
        )}
        {others.map((c) => (
          <li key={c.id}>
            <Link href={circleHref(c.id)} className={row}>
              <strong>{c.private_name}</strong>
            </Link>
          </li>
        ))}
      </ul>
      {others.length === 0 && <p>{t("circles.empty", lang)}</p>}
      <CreateCircleForm lang={lang} />
    </main>
  );
}
