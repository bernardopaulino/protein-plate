"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useState,
  useSyncExternalStore,
  useTransition,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Button } from "@/components/ui/button";
import { localDate, weekDates, type DayLogEntry } from "@/domain/day-log";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { logDayAction, unlogDayAction } from "@/server/actions/day-log";

/** The marked dates, by local date. */
export type DayLogs = Record<string, DayLogEntry>;

/** The day also changes with the app open or in the background. */
function subscribeToDay(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const localToday = () => localDate(new Date());

/** The person's local date; null on the server (it doesn't know the time zone). */
export function useLocalToday(): string | null {
  return useSyncExternalStore(subscribeToDay, localToday, () => null);
}

/** A date read in UTC, so its weekday doesn't move with the time zone. */
const atNoon = (date: string) => new Date(`${date}T12:00:00Z`);

/**
 * "Comi isto hoje": optional, one tap marks today with the day as it is, and the week shows the
 * protein of the marked days. Days without a mark are just empty: no color, no "falhaste".
 */
export function DayLog({
  today,
  logs,
  setLogs,
  canLog,
  total,
  currentRevision,
}: {
  /** The person's local date (`useLocalToday`). */
  today: string | null;
  logs: DayLogs;
  setLogs: Dispatch<SetStateAction<DayLogs>>;
  /** The day has foods and everything is saved (the server marks the stored day). */
  canLog: boolean;
  /** The protein of the day on screen. */
  total: number;
  currentRevision: () => number;
}) {
  const t = useTranslations("today.log");
  const lang = HTML_LANG[useLocale()];
  // Successes are only announced (the week already shows them); errors are also shown
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  if (!today) return null;

  const todayLog = logs[today];
  const weekday = new Intl.DateTimeFormat(lang, { weekday: "narrow", timeZone: "UTC" });
  const fullDate = new Intl.DateTimeFormat(lang, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  const mark = () =>
    startTransition(async () => {
      // The date of the tap, not of the last render
      const date = localToday();
      const result = await logDayAction({ date, revision: currentRevision() }).catch(() => null);
      if (result?.ok) {
        setLogs((prev) => ({ ...prev, [date]: result.data }));
        setMessage({
          text: t("marked", { grams: formatProtein(result.data.proteinG, lang) }),
          error: false,
        });
      } else {
        setMessage({ text: result?.code === "stale" ? t("stillSaving") : t("error"), error: true });
      }
    });
  const unmark = () =>
    startTransition(async () => {
      const result = await unlogDayAction({ date: today }).catch(() => null);
      if (result?.ok) {
        setLogs(({ [today]: _removed, ...rest }) => rest);
        setMessage({ text: t("unmarked"), error: false });
      } else {
        setMessage({ text: t("error"), error: true });
      }
    });

  // The day changed after it was marked: only then is there something to update
  const outdated = todayLog !== undefined && Math.round(todayLog.proteinG) !== Math.round(total);

  return (
    <section aria-labelledby="day-log-title" className="flex flex-col gap-3">
      <h2 id="day-log-title" className="text-sm font-semibold text-muted">
        {t("title")}
      </h2>
      <ol aria-label={t("weekLabel")} className="grid grid-cols-7">
        {weekDates(today).map((date) => {
          const log = logs[date];
          return (
            <li key={date} className="flex flex-col items-center gap-1 text-xs">
              <span
                aria-hidden
                className={cn(
                  "grid size-9 place-items-center rounded-full border font-semibold uppercase",
                  log
                    ? "border-primary bg-primary text-on-primary"
                    : date === today
                      ? "border-text text-text"
                      : "border-border text-muted",
                )}
              >
                {weekday.format(atNoon(date))}
              </span>
              <span aria-hidden className="min-h-4 text-muted tabular">
                {log ? t("grams", { grams: formatProtein(log.proteinG, lang) }) : null}
              </span>
              <span className="sr-only">
                {log
                  ? t("dayMarked", {
                      date: fullDate.format(atNoon(date)),
                      grams: formatProtein(log.proteinG, lang),
                    })
                  : t("dayEmpty", { date: fullDate.format(atNoon(date)) })}
              </span>
            </li>
          );
        })}
      </ol>
      {todayLog ? (
        <div className="flex flex-wrap items-center gap-x-2">
          <p className="mr-auto text-sm">
            {t("todayMarked", { grams: formatProtein(todayLog.proteinG, lang) })}
          </p>
          {outdated ? (
            <Button size="sm" variant="soft" onClick={mark} disabled={!canLog || pending}>
              {t("update")}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={unmark} disabled={pending}>
            {t("unmark")}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={mark} disabled={!canLog || pending}>
          <Check aria-hidden />
          {t("mark")}
        </Button>
      )}
      <p role="status" className={message?.error ? "text-sm text-muted" : "sr-only"}>
        {message?.text}
      </p>
    </section>
  );
}
