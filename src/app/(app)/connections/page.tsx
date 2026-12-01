import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { groupRelationships } from "@/features/relationships/group";
import { getMyRelationships } from "@/features/relationships/queries";
import { RequestList, type RowKind } from "@/features/relationships/request-lists";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function ConnectionsPage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const { profileId, type } = ctx.acting;
  const g = groupRelationships(await getMyRelationships(profileId), type);
  const sections: { kind: RowKind; heading: "incoming" | "sent" | "connected" | "followers" | "following"; rows: typeof g.incoming }[] = [
    { kind: "incoming", heading: "incoming", rows: g.incoming },
    { kind: "sent", heading: "sent", rows: g.sent },
    { kind: "connected", heading: "connected", rows: g.connections },
    ...(type === "business"
      ? [{ kind: "followers" as const, heading: "followers" as const, rows: g.followers }]
      : [{ kind: "following" as const, heading: "following" as const, rows: g.following }]),
  ];
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4">
      <h1 className="font-heading text-2xl">{t("connections.title", lang)}</h1>
      {sections.map((s) => (
        <section key={s.kind} aria-labelledby={`h-${s.kind}`} className="flex flex-col gap-2">
          <h2 id={`h-${s.kind}`} className="font-heading text-lg">
            {t(`connections.${s.heading}`, lang)}
          </h2>
          <RequestList rows={s.rows} kind={s.kind} lang={lang} />
        </section>
      ))}
    </main>
  );
}
