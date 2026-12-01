import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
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
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("edit.title", lang)}</h1>
      <PersonEditForm
        key={p.handle}
        lang={lang}
        initial={{ displayName: p.display_name, bio: p.bio ?? "", tags: p.what_i_do.join(", ") }}
      />
    </main>
  );
}
