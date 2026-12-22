"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { localDate, weekDates, type DayLogEntry } from "@/domain/day-log";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { logDayAction, unlogDayAction } from "@/server/actions/day-log";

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
function useLocalToday(): string | null {
  return useSyncExternalStore(subscribeToDay, localToday, () => null);
}

/** A date read in UTC, so its weekday doesn't move with the time zone. */
const atNoon = (date: string) => new Date(`${date}T12:00:00Z`);

/**
 * "Comi isto hoje": optional, one tap marks today with the day as it is, and the week shows the
 * protein of the marked days. Days without a mark are just empty: no color, no "falhaste".
 */
export function DayLog({
  initialLogs,
  canLog,
  currentRevision,
}: {
  initialLogs: Record<string, DayLogEntry>;
  /** The day has foods and everything is saved (the server marks the stored day). */
  canLog: boolean;
  currentRevision: () => number;
}) {
  const t = useTranslations("today.log");
  const lang = HTML_LANG[useLocale()];
  const today = useLocalToday();
  const [logs, setLogs] = useState(initialLogs);
  // Successes are only announced (the week already shows them); errors are also shown
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  if (!today) return null;

  const todayLog = logs[today];
  const weekday = new Intl.DateTimeFormat(lang, { weekday: "narrow", timeZone: "UTC" });
  const dayNumber = new Intl.DateTimeFormat(lang, { day: "numeric", timeZone: "UTC" });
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

  return (
    <section
      aria-labelledby="day-log-title"
      className="flex flex-col gap-3 border-t border-border pt-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="day-log-title" className="font-semibold">
          {t("title")}
        </h2>
        <p className="text-sm text-muted">{t("lead")}</p>
      </div>
      <ol aria-label={t("weekLabel")} className="grid grid-cols-7 gap-1">
        {weekDates(today).map((date) => {
          const log = logs[date];
          const isToday = date === today;
          return (
            <li
              key={date}
              className={cn(
                "flex min-h-18 flex-col items-center justify-center gap-0.5 rounded-card border py-1.5 text-xs",
                log ? "border-border bg-surface text-text" : "border-transparent text-muted",
                isToday && "border-text",
              )}
            >
              <span aria-hidden className="uppercase">
                {weekday.format(atNoon(date))}
              </span>
              <span aria-hidden className="tabular-nums">
                {dayNumber.format(atNoon(date))}
              </span>
              <span aria-hidden className="font-semibold tabular-nums">
                {log ? t("grams", { grams: formatProtein(log.proteinG, lang) }) : "·"}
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
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-1.5 text-sm">
            <Check aria-hidden className="size-4" />
            {t("todayMarked", { grams: formatProtein(todayLog.proteinG, lang) })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={mark} disabled={!canLog || pending}>
              {t("update")}
            </Button>
            <Button size="sm" variant="ghost" onClick={unmark} disabled={pending}>
              {t("unmark")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={mark} disabled={!canLog || pending}>
            <Check aria-hidden />
            {t("mark")}
          </Button>
        </div>
      )}
      <p role="status" className={message?.error ? "text-sm text-muted" : "sr-only"}>
        {message?.text}
      </p>
    </section>
  );
}
