import type { Metadata } from "next";
import { site } from "@/config/site";
import { redirect } from "next/navigation";
import { flags } from "@/config/flags";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircleChoices } from "@/features/circles/queries";
import { StoryComposer } from "@/features/stories/composer";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: site.name, robots: { index: false, follow: false } };

export default async function StoryComposerPage() {
  if (!flags.stories) redirect("/home");
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/home");
  const circles = await listCircleChoices(ctx.acting.profileId);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("story.composer.title", lang)}</h1>
      <StoryComposer lang={lang} circles={circles} />
    </main>
  );
}
