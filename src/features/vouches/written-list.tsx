"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { t, type Lang } from "@/lib/i18n";
import { saveTop8, type VouchActionResult } from "./actions";
import type { WrittenRowModel } from "./view-models";

type Op = "feature" | "unfeature" | "up" | "down";

const btn =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-input px-4 text-sm font-medium hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-50";

function ReplaceControl({
  inId,
  name,
  featured,
  pending,
  lang,
  onSwap,
}: {
  inId: string;
  name: string;
  featured: WrittenRowModel[];
  pending: boolean;
  lang: Lang;
  onSwap: (outId: string) => void;
}) {
  const [outId, setOutId] = useState(featured[0]?.id ?? "");
  const selectId = `replace-${inId}`;
  return (
    <details className="w-full">
      <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-border-input px-4 text-sm font-medium hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-blue">
        {t("vouch.action.replace", lang)}
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        <label htmlFor={selectId} className="text-sm">
          {t("vouch.action.replaceWhich", lang)}
        </label>
        <select
          id={selectId}
          value={outId}
          onChange={(e) => setOutId(e.target.value)}
          className="min-h-11 rounded-xl border border-border-input bg-surface px-3 text-base"
        >
          {featured.map((f) => (
            <option key={f.id} value={f.id}>
              {f.position}. {f.name ?? t("viewAs.card.unknownName", lang)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`${btn} self-start`}
          disabled={pending || !outId}
          aria-label={`${t("vouch.aria.replace", lang)} ${name}`}
          onClick={() => onSwap(outId)}
        >
          {t("common.confirm", lang)}
        </button>
      </div>
    </details>
  );
}

// The action revalidates /vouches on success and failure, so the list re-renders from the stored order.
// Models carry no audience or circle, only `narrowed`.
export function WrittenList({ rows, lang }: { rows: WrittenRowModel[]; lang: Lang }) {
  const [result, setResult] = useState<VouchActionResult | null>(null);
  const [pending, start] = useTransition();
  const featured = rows.filter((r) => r.position !== null);
  const first = featured[0]?.id;
  const last = featured[featured.length - 1]?.id;

  function run(op: Op, vouchId: string) {
    start(async () => setResult(await saveTop8({ op, vouchId })));
  }

  function swapIn(outId: string, inId: string) {
    start(async () => setResult(await saveTop8({ op: "swap", outId, inId })));
  }

  const full = featured.length >= 8;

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
          const isFeatured = r.position !== null;
          const aria = (k: "feature" | "unfeature" | "up" | "down") => `${t(`vouch.aria.${k}`, lang)} ${name}`;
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
                {isFeatured && (
                  <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-sm">
                    {t("vouch.written.featured", lang)} · {t("vouch.written.position", lang)} {r.position}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap break-words">{r.body}</p>
              {isFeatured && r.narrowed && (
                <p className="text-sm text-text-secondary">{t("vouch.written.narrowNote", lang)}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {isFeatured ? (
                  <>
                    <button type="button" className={btn} disabled={pending || r.id === first} aria-label={aria("up")} onClick={() => run("up", r.id)}>
                      {t("vouch.action.up", lang)}
                    </button>
                    <button type="button" className={btn} disabled={pending || r.id === last} aria-label={aria("down")} onClick={() => run("down", r.id)}>
                      {t("vouch.action.down", lang)}
                    </button>
                    <button type="button" className={btn} disabled={pending} aria-label={aria("unfeature")} onClick={() => run("unfeature", r.id)}>
                      {t("vouch.action.unfeature", lang)}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={btn} disabled={pending} aria-label={aria("feature")} onClick={() => run("feature", r.id)}>
                      {t("vouch.action.feature", lang)}
                    </button>
                    {full && (
                      <ReplaceControl
                        inId={r.id}
                        name={name}
                        featured={featured}
                        pending={pending}
                        lang={lang}
                        onSwap={(outId) => swapIn(outId, r.id)}
                      />
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 text-sm text-text-secondary">
                <time dateTime={r.createdAt}>{r.createdAt.slice(0, 10)}</time>
                <Link href={`/vouches/${r.id}/edit`} prefetch={false} className="inline-flex min-h-11 items-center px-2 text-brand-blue dark:text-link-on-dark underline">
                  {t("vouch.action.edit", lang)}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
