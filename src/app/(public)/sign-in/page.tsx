import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/features/auth/sign-in-form";
import { isSafeReturnPath } from "@/features/auth/schema";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import "@/features/auth/sign-in.css";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ new?: string }> }): Promise<Metadata> {
  const [{ new: isNew }, lang] = await Promise.all([searchParams, getInterfaceLanguage()]);
  const creating = isNew === "1";
  return pageMetadata({ title: t(creating ? "landing.s.foot.create" : "landing.s.foot.signIn", lang), path: creating ? "/sign-in?new=1" : "/sign-in", lang });
}
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; new?: string }> }) {
  const { next, error, new: isNew } = await searchParams;
  // The same email link creates the account, so "create" only changes the words on this screen.
  const creating = isNew === "1";
  const safeNext = isSafeReturnPath(next) ? next : undefined;
  const query = new URLSearchParams();
  if (!creating) query.set("new", "1");
  if (safeNext) query.set("next", safeNext);
  const otherHref = query.size ? `/sign-in?${query}` : "/sign-in";
  const lang = await getInterfaceLanguage();
  // Read on the server only, so the flag never reaches the client bundle.
  const googleEnabled = process.env.AUTH_GOOGLE_ENABLED === "true";
  return (
    <main data-bare className="pv-screen">
      {/* Plain imgs: next/image adds an inline style attribute, which the CSP blocks. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/landing/background-wide.webp" alt="" aria-hidden="true" className="pv-bg" />
      <span aria-hidden="true" className="pv-tint" />
      <div className="pv-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/pavio-light-icon.svg" alt="Pavio" width={200} height={220} className="pv-logo" />
        <h1 className="pv-title">{t(creating ? "auth.createTitle" : "auth.title", lang)}</h1>
        <p className="pv-sub">{t(creating ? "auth.createHint" : "auth.tagline", lang)}</p>
        {error === "link_expired" && (
          <p role="alert" className="pv-notice">
            {t("auth.linkExpired", lang)}
          </p>
        )}
        <SignInForm lang={lang} next={safeNext} googleEnabled={googleEnabled} />
        <p className="pv-footer">
          {t(creating ? "auth.haveAccount" : "auth.newHere", lang)}{" "}
          <Link href={otherHref} prefetch={false} className="pv-link">
            {t(creating ? "auth.signInLink" : "auth.createAccount", lang)}
          </Link>
        </p>
      </div>
    </main>
  );
}
