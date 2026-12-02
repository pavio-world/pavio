import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircles } from "@/features/circles/queries";
import { AudienceFields } from "@/features/content/audience-fields";
import { uploadPhoto } from "@/features/content/actions";
import { PhotoList } from "@/features/content/photo-list";
import { getMyPhotos, getPhotoAudiences, PHOTOS_PER_PAGE } from "@/features/content/queries";
import { signUrls } from "@/features/content/storage";
import { UploadForm } from "@/features/content/upload-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pavio" };

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const [ctx, lang, sp] = await Promise.all([getActingContext(), getInterfaceLanguage(), searchParams]);
  if (!ctx) redirect("/home");
  const acting = ctx.acting.profileId;
  const n = Number(sp.page);
  const page = Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1;

  const [photos, all] = await Promise.all([getMyPhotos(acting, page), listCircles(acting)]);
  const circles = all.map((c) => ({ id: c.id, label: c.private_name }));
  const paths = photos.flatMap((p) => (p.imagePath ? [p.imagePath] : []));
  const [audiences, urls] = await Promise.all([
    getPhotoAudiences(photos.map((p) => p.id)),
    signUrls(await createClient(), paths),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("gallery.title", lang)}</h1>
      <UploadForm action={uploadPhoto} kind="gallery" lang={lang} fileField="photo" fileRequired submitLabel={t("gallery.upload", lang)}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="gallery-caption">{t("gallery.caption", lang)}</Label>
          <Input id="gallery-caption" name="caption" maxLength={500} className="min-h-11" />
        </div>
        <AudienceFields circles={circles} lang={lang} />
      </UploadForm>
      {/* shortcut: a full page shows Next even when it is the last, upgrade if a count query is added */}
      <PhotoList
        lang={lang}
        photos={photos}
        audiences={audiences}
        urls={urls}
        circles={circles}
        page={page}
        hasNext={photos.length === PHOTOS_PER_PAGE}
      />
    </main>
  );
}
