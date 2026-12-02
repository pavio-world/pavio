import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
export function BackHomeLink({ signedIn, lang }: { signedIn: boolean; lang: Lang }) {
  if (!signedIn) return null;
  return (
    <Link href="/home" prefetch={false} className="inline-flex min-h-11 items-center text-sm underline">
      {t("search.backHome", lang)}
    </Link>
  );
}
