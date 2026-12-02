import { Button } from "@/components/ui/button";
import { t, type Lang } from "@/lib/i18n";

type Props = { pageType: "person" | "business"; lang: Lang };

// Same label, state and note for every simulated viewer; no action, no link.
export function DisabledRelationshipButton({ pageType, lang }: Props) {
  const label = pageType === "business" ? "relationship.button.follow" : "relationship.button.connect";
  return (
    <div className="flex flex-col items-start gap-1">
      <Button type="button" disabled aria-describedby="preview-button-note">
        {t(label, lang)}
      </Button>
      <p id="preview-button-note" className="text-sm text-muted-foreground">
        {t("viewAs.button.note", lang)}
      </p>
    </div>
  );
}
