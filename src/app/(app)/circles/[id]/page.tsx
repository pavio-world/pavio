import { notFound, redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { AddMemberForm, DeleteCircleButton, LabelForm, RemoveMemberButton, RenameForm } from "@/features/circles/circle-forms";
import { prefillLabel, pickCandidates } from "@/features/circles/label";
import { getCircle, getMembers } from "@/features/circles/queries";
import { getMyRelationships } from "@/features/relationships/queries";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { uuidSchema } from "@/lib/validation";

export const metadata = { title: "Pavio" }; // static: never a circle name

export default async function CircleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, ctx, lang] = await Promise.all([params, getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  if (!uuidSchema.safeParse(id).success) notFound();
  const circle = await getCircle(id, ctx.acting.profileId);
  if (!circle) notFound();

  const fixed = circle.is_all_followers;
  const title = fixed ? t("circles.allFollowers", lang) : circle.private_name;
  const labelForm = (
    <LabelForm id={id} show={circle.show_member_label} initial={prefillLabel(circle.member_label, title)} lang={lang} />
  );

  if (fixed) {
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4">
        <h1 className="font-heading text-2xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{t("circles.allFollowersAuto", lang)}</p>
        {labelForm}
      </main>
    );
  }

  const [members, rels] = await Promise.all([getMembers(id), getMyRelationships(ctx.acting.profileId)]);
  const memberIds = new Set(members.map((m) => m.member_profile_id));
  const candidates = pickCandidates(rels, ctx.acting.type, memberIds).map((r) => ({
    id: r.other_profile_id,
    name: r.other_display_name,
  }));

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4">
      <h1 className="font-heading text-2xl">{title}</h1>
      <RenameForm id={id} name={circle.private_name} lang={lang} />
      {labelForm}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("circles.membersHeading", lang)}</h2>
        {members.length === 0 && <p className="text-sm text-muted-foreground">{t("circles.noMembers", lang)}</p>}
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.member_profile_id} className="flex min-h-11 items-center gap-3 rounded-xl border bg-card p-3">
              <span className="flex-1">{m.member?.display_name}</span>
              <RemoveMemberButton circleId={id} profileId={m.member_profile_id} lang={lang} />
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{t("circles.removalNote", lang)}</p>
        <AddMemberForm circleId={id} candidates={candidates} lang={lang} />
      </section>
      <DeleteCircleButton id={id} lang={lang} />
    </main>
  );
}
