import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircles } from "@/features/circles/queries";
import { timeLeft } from "@/features/content/expiry";
import { getMyStatus } from "@/features/content/queries";
import { UpdateControl } from "@/features/content/update-control";
import { updateBusiness } from "@/features/business/actions";
import { BusinessForm } from "@/features/business/business-form";
import { getPublicProfile } from "@/features/profiles/queries";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function EditBusinessPage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx || ctx.acting.type !== "business") redirect("/home");
  const p = await getPublicProfile(ctx.acting.handle);
  if (!p) redirect("/home");
  const details = p.business_details as { category: string | null } | { category: string | null }[] | null;
  const category = (Array.isArray(details) ? details[0] : details)?.category ?? "";
  const [circles, status] = await Promise.all([listCircles(ctx.acting.profileId), getMyStatus(ctx.acting.profileId)]);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("business.editTitle", lang)}</h1>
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
      <BusinessForm
        key={p.handle}
        lang={lang}
        action={updateBusiness}
        submitKey="common.save"
        confirmHandleChange
        initial={{ handle: p.handle, displayName: p.display_name, category, city: p.city ?? "", bio: p.bio ?? "", dotColour: p.dot_colour }}
      />
    </main>
  );
}
