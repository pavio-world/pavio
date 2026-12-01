"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { t, type Lang } from "@/lib/i18n";
import { removeRelationship, respond, type ActionResult } from "./actions";
import type { RelationshipRow } from "./queries";

export type RowKind = "incoming" | "sent" | "connected" | "followers" | "following";

const btn = "inline-flex min-h-11 items-center rounded-pill border px-4";
const primary = "inline-flex min-h-11 items-center rounded-pill bg-primary px-4 text-primary-foreground";

function Row({ row, kind, lang }: { row: RelationshipRow; kind: RowKind; lang: Lang }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const id = row.relationship_id;

  const run = (call: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const r = await call();
      if (!r.ok) setError(r.message);
    });
  const remove = () => run(() => removeRelationship({ relationshipId: id }));
  const b = (key: Parameters<typeof t>[0], onClick: () => void, cls = btn) => (
    <button type="button" className={cls} disabled={pending} onClick={onClick}>
      {t(key, lang)}
    </button>
  );

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
      <Link href={`/${row.other_handle}`} className="min-h-11 flex-1 content-center underline-offset-2 hover:underline">
        <strong>{row.other_display_name}</strong> <span className="text-muted-foreground">@{row.other_handle}</span>
      </Link>
      {kind === "incoming" && (
        <>
          {b("relationship.button.accept", () => run(() => respond({ relationshipId: id, accept: true })), primary)}
          {b("relationship.button.decline", () => run(() => respond({ relationshipId: id, accept: false })))}
        </>
      )}
      {kind === "sent" && b("relationship.button.withdraw", remove)}
      {kind === "following" && b("relationship.button.unfollow", remove)}
      {kind === "connected" && (
        <>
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
      {error && (
        <p role="alert" className="w-full text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

export function RequestList({ rows, kind, lang }: { rows: RelationshipRow[]; kind: RowKind; lang: Lang }) {
  if (rows.length === 0) return <p className="text-muted-foreground">{t(`connections.empty.${kind}`, lang)}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <Row key={r.relationship_id} row={r} kind={kind} lang={lang} />
      ))}
    </ul>
  );
}
