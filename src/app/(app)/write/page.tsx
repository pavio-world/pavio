import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { PostForm } from "@/features/content/post-form";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function WritePage() {
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/home");
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("post.new.title", lang)}</h1>
      <PostForm lang={lang} />
    </main>
  );
}
