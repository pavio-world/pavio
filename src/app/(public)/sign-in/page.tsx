import { SignInForm } from "@/features/auth/sign-in-form";
import { isSafeReturnPath } from "@/features/auth/schema";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import "@/features/auth/sign-in.css";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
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
        <h1 className="pv-title">{t("auth.title", lang)}</h1>
        <p className="pv-sub">{t("auth.tagline", lang)}</p>
        {error === "link_expired" && (
          <p role="alert" className="pv-notice">
            {t("auth.linkExpired", lang)}
          </p>
        )}
        <SignInForm lang={lang} next={isSafeReturnPath(next) ? next : undefined} googleEnabled={googleEnabled} />
        {/* The same email link creates the account, so this only takes a new person to the email field. */}
        <p className="pv-footer">
          {t("auth.newHere", lang)}{" "}
          <a href="#email" className="pv-link">
            {t("auth.createAccount", lang)}
          </a>
        </p>
      </div>
    </main>
  );
}
