import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";

// Shown to the owner in the empty Top 8 position of their own page.
export function OwnerPrompt({ pageType, lang }: { pageType: "person" | "business"; lang: Lang }) {
  return (
    <p className="text-sm text-muted-foreground">
      <Link
        href="/vouches"
        prefetch={false}
        className="inline-flex min-h-11 items-center text-brand-blue dark:text-link-on-dark underline underline-offset-4"
      >
        {t(pageType === "business" ? "vouch.prompt.business" : "vouch.prompt.person", lang)}
      </Link>
    </p>
  );
}
