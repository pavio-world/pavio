"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink, signInWithGoogle } from "@/features/auth/actions";
import { t, type Lang } from "@/lib/i18n";

export function SignInForm({ lang, next, googleEnabled }: { lang: Lang; next?: string; googleEnabled: boolean }) {
  const [state, action, pending] = useActionState(sendMagicLink, null);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3">
        {next && <input type="hidden" name="next" value={next} />}
        <Label htmlFor="email">{t("auth.emailLabel", lang)}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="send"
          required
          aria-invalid={state?.ok === false}
          aria-describedby="email-status"
        />
        <Button type="submit" disabled={pending}>
          {t("auth.sendLink", lang)}
        </Button>
        <p id="email-status" role="status" className={state?.ok === false ? "text-sm text-destructive" : "text-sm"}>
          {state?.message}
        </p>
      </form>
      {googleEnabled && (
        <form action={signInWithGoogle} className="flex flex-col gap-3">
          {next && <input type="hidden" name="next" value={next} />}
          <p className="text-center text-sm text-muted-foreground">{t("auth.or", lang)}</p>
          <Button type="submit" variant="outline">
            {t("auth.google", lang)}
          </Button>
        </form>
      )}
    </div>
  );
}
