import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircles } from "@/features/circles/queries";
import { timeLeft } from "@/features/content/expiry";
import { getMyStatus } from "@/features/content/queries";
import { UpdateControl } from "@/features/content/update-control";
import { PersonEditForm } from "@/features/profiles/person-edit-form";
import { getPublicProfile } from "@/features/profiles/queries";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function EditPersonPage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/home");
  if (ctx.acting.type === "business") redirect("/business/edit");
  const p = await getPublicProfile(ctx.acting.handle);
  if (!p) redirect("/home");
  const [circles, status] = await Promise.all([listCircles(ctx.acting.profileId), getMyStatus(ctx.acting.profileId)]);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("edit.title", lang)}</h1>
      <UpdateControl
        lang={lang}
        circles={circles.map((c) => ({ id: c.id, label: c.private_name }))}
        current={
          status && {
            id: status.id,
            text: status.text,
            emoji: status.emoji,
            place: status.place,
            left: timeLeft(status.expiresAt, new Date().toISOString()),
          }
        }
      />
      <PersonEditForm
        key={p.handle}
        lang={lang}
        initial={{ displayName: p.display_name, bio: p.bio ?? "", tags: p.what_i_do.join(", ") }}
      />
    </main>
  );
}
