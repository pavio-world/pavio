"use client";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { t, type Lang } from "@/lib/i18n";
import { removeRelationship, respond, sendRequest, type ActionResult } from "./actions";
import type { ButtonState } from "./button-state";

type Props = {
  state: Exclude<ButtonState, "none" | "sign_in" | "finish_setup">;
  pageId: string;
  relationshipId: string | null;
  lang: Lang;
};

const btn = "inline-flex min-h-11 items-center rounded-pill border px-4";
const primary = "inline-flex min-h-11 items-center rounded-pill bg-primary px-4 text-primary-foreground";

// Decides nothing: the state comes from decideButton on the server.
export function RelationshipButton({ state, pageId, relationshipId, lang }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const run = (call: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const r = await call();
      if (!r.ok) setError(r.message);
    });
  const remove = () => relationshipId && run(() => removeRelationship({ relationshipId }));
  const answer = (accept: boolean) => relationshipId && run(() => respond({ relationshipId, accept }));
  const send = (kind: "connection" | "follow") => run(() => sendRequest({ targetId: pageId, kind }));

  const b = (key: Parameters<typeof t>[0], onClick: () => unknown, cls = btn) => (
    <button type="button" className={cls} disabled={pending} onClick={() => void onClick()}>
      {t(key, lang)}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-3">
      {state === "connect" && b("relationship.button.connect", () => send("connection"), primary)}
      {state === "follow" && b("relationship.button.follow", () => send("follow"), primary)}
      {state === "request_sent" && (
        <>
          <span>{t("relationship.button.requestSent", lang)}</span>
          {b("relationship.button.withdraw", remove)}
        </>
      )}
      {state === "respond" && (
        <>
          {b("relationship.button.accept", () => answer(true), primary)}
          {b("relationship.button.decline", () => answer(false))}
        </>
      )}
      {state === "connected" && (
        <>
          <span>{t("relationship.button.connected", lang)}</span>
          {b("relationship.button.remove", () => setConfirming(true))}
          <ConfirmDialog
            open={confirming}
            title={t("relationship.button.remove", lang)}
            body={t("relationship.button.confirmRemove", lang)}
            confirmText={t("relationship.button.remove", lang)}
            cancelText={t("common.cancel", lang)}
            onConfirm={() => {
              setConfirming(false);
              remove();
            }}
            onCancel={() => setConfirming(false)}
          />
        </>
      )}
      {state === "following" && (
        <>
          <span>{t("relationship.button.following", lang)}</span>
          {b("relationship.button.unfollow", remove)}
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
