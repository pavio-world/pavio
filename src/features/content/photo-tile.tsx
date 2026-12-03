import { t, type Lang } from "@/lib/i18n";
import { PhotoTileDialog } from "./photo-tile-dialog";
import type { PhotoTileModel } from "./view-models";

// Display only. A null url (not signed, or not readable) shows a neutral placeholder.
export function PhotoTile({ model, lang }: { model: PhotoTileModel; lang: Lang }) {
  if (!model.url) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-xl bg-surface-subtle p-2 text-center text-sm text-text-secondary">
        {t("photo.unavailable", lang)}
      </div>
    );
  }
  return (
    <PhotoTileDialog
      url={model.url}
      caption={model.caption}
      alt={model.caption ?? t("photo.alt", lang)}
      closeLabel={t("photo.close", lang)}
      unavailableLabel={t("photo.unavailable", lang)}
    />
  );
}
