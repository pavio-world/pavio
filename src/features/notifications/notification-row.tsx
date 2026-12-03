import Link from "next/link";
import type { ReactNode } from "react";
import { InitialsAvatar } from "@/components/initials-avatar";
import { t, type Lang } from "@/lib/i18n";
import { formatWeekDate, formatWhen, fillVars } from "./format";
import { openNotification } from "./actions";
import type { Row } from "./view-model";

// Display only: every decision (target, name, sentence) comes from buildRow.
export function NotificationRow({ row, lang }: { row: Row; lang: Lang }) {
  const isWeekly = row.sentence.n !== undefined;
  const sentence = fillVars(t(row.sentence.key, lang), { n: row.sentence.n });
  const range = row.weekRange
    ? fillVars(t("notifications.weekRange", lang), {
        start: formatWeekDate(row.weekRange.start, lang),
        end: formatWeekDate(row.weekRange.end, lang),
      })
    : null;

  const body: ReactNode = (
    <>
      {row.avatar ? (
        <InitialsAvatar name={row.avatar.name} colour={row.avatar.colour} />
      ) : (
        <span aria-hidden="true" className="size-10 shrink-0 rounded-full bg-surface-subtle" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block break-words">
          {!isWeekly && <strong>{row.name ?? t("notifications.someone", lang)}</strong>}
          {!isWeekly && " "}
          {sentence}
        </span>
        {range && <span className="block text-sm text-text-secondary">{range}</span>}
        <span className="block text-sm text-text-secondary">{formatWhen(row.when, lang)}</span>
      </span>
      {row.unread && (
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium">
          <span aria-hidden="true" className="size-2 rounded-full bg-brand-blue" />
          {t("notifications.new", lang)}
        </span>
      )}
    </>
  );
  const box = `flex min-h-11 w-full items-center gap-3 rounded-xl border border-border p-3 text-left ${row.unread ? "bg-surface-subtle" : "bg-surface"}`;
  const focus = "focus-visible:outline-2 focus-visible:outline-brand-blue";

  return (
    <li>
      {row.target && row.unread ? (
        <form action={openNotification}>
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="to" value={row.target} />
          <button type="submit" className={`${box} ${focus}`}>
            {body}
          </button>
        </form>
      ) : row.target ? (
        <Link href={row.target} prefetch={false} className={`${box} ${focus}`}>
          {body}
        </Link>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}
