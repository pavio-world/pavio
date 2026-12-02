"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { t, type Lang } from "@/lib/i18n";
import { setVouchHidden, type VouchActionResult } from "./actions";
import type { ReceivedRowModel } from "./view-models";

const btn =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-input px-4 text-sm font-medium hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-50";

// One control per row: hide or show again. No edit, delete or feature control. Models carry no audience or circle.
// The action revalidates /vouches, so the list reloads after each call. The author is never notified.
export function ReceivedList({ rows, lang }: { rows: ReceivedRowModel[]; lang: Lang }) {
  const [result, setResult] = useState<VouchActionResult | null>(null);
  const [pending, start] = useTransition();

  function toggle(vouchId: string, hidden: boolean) {
    start(async () => setResult(await setVouchHidden({ vouchId, hidden })));
  }

  return (
    <>
      {result && !result.ok ? (
        <p role="alert" className="rounded-xl bg-[#FBE8E8] p-3 text-sm text-[#9E2626]">
          {result.message}
        </p>
      ) : (
        <p role="status" className="sr-only" />
      )}
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const name = r.name ?? t("viewAs.card.unknownName", lang);
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                {r.href ? (
                  <Link href={r.href} prefetch={false} className="font-medium text-brand-blue dark:text-link-on-dark underline">
                    {name}
                  </Link>
                ) : (
                  <span className="font-medium">{name}</span>
                )}
                {r.handle && <span className="text-sm text-text-secondary">@{r.handle}</span>}
                {r.hidden && (
                  <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-sm">
                    {t("vouch.received.hiddenState", lang)}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap break-words">{r.body}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <time dateTime={r.createdAt} className="text-sm text-text-secondary">
                  {r.createdAt.slice(0, 10)}
                </time>
                <button
                  type="button"
                  className={btn}
                  disabled={pending}
                  aria-label={`${t(r.hidden ? "vouch.aria.show" : "vouch.aria.hide", lang)} ${name}`}
                  onClick={() => toggle(r.id, !r.hidden)}
                >
                  {t(r.hidden ? "vouch.received.show" : "vouch.received.hide", lang)}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
