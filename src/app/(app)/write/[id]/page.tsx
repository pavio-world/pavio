import { notFound, redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { idSchema } from "@/features/content/schema";
import { getMyPostForEdit } from "@/features/content/queries";
import { PostForm } from "@/features/content/post-form";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata = { title: "Pavio" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, ctx, lang] = await Promise.all([params, getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/home");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) notFound();
  // Missing, not a post and another profile's post all give the same 404.
  const post = await getMyPostForEdit(parsed.data, ctx.acting.profileId);
  if (!post) notFound();
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("post.edit.title", lang)}</h1>
      <PostForm lang={lang} post={{ id: post.id, title: post.title, body: post.body }} />
    </main>
  );
}
