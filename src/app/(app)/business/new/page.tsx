import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { createBusiness } from "@/features/business/actions";
import { BusinessForm } from "@/features/business/business-form";
import { SwitchToPersonButton } from "@/features/business/switch-to-person";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function NewBusinessPage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const person = ctx.managed.find((m) => m.role === "person");
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("business.createTitle", lang)}</h1>
      {ctx.acting.type === "business" ? (
        <>
          <p>{t("business.mustActAsPerson", lang)}</p>
          {person && <SwitchToPersonButton personId={person.profileId} label={t("business.switchToPerson", lang)} />}
        </>
      ) : (
        <BusinessForm lang={lang} action={createBusiness} submitKey="business.create" />
      )}
    </main>
  );
}
