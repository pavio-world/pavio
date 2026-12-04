"use client";

import { useActionState } from "react";
import { sendMagicLink, signInWithGoogle } from "@/features/auth/actions";
import { t, type Lang } from "@/lib/i18n";

const line = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function SignInForm({ lang, next, googleEnabled }: { lang: Lang; next?: string; googleEnabled: boolean }) {
  const [state, action, pending] = useActionState(sendMagicLink, null);
  return (
    <>
      <form action={action} className="pv-form pv-form-first">
        {next && <input type="hidden" name="next" value={next} />}
        <label htmlFor="email" className="pv-field">
          <svg {...line}>
            <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
            <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
          </svg>
          <span className="sr-only">{t("auth.emailLabel", lang)}</span>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="send"
            required
            placeholder={t("auth.emailPlaceholder", lang)}
            aria-invalid={state?.ok === false}
            aria-describedby="email-status"
          />
        </label>
        <p id="email-status" role="status" className="pv-status" data-error={state?.ok === false ? "" : undefined}>
          {state?.message}
        </p>
        <button type="submit" disabled={pending} className="pv-btn pv-primary">
          {pending ? (
            <span className="pv-spinner" aria-hidden="true" />
          ) : (
            <svg {...line}>
              <rect x="3" y="4.5" width="18" height="15" rx="5" />
              <path d="M3.5 12h17" />
            </svg>
          )}
          {t(pending ? "auth.sending" : "auth.sendLink", lang)}
          {!pending && (
            <svg {...line}>
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
          )}
        </button>
      </form>
      {googleEnabled && (
        <form action={signInWithGoogle} className="pv-form">
          {next && <input type="hidden" name="next" value={next} />}
          <p className="pv-divider">{t("auth.or", lang)}</p>
          <button type="submit" className="pv-btn pv-google">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            {t("auth.google", lang)}
          </button>
        </form>
      )}
    </>
  );
}
