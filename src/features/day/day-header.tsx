"use client";

import { CloudAlert, CloudCheck, Loader2, Pencil, RefreshCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";
import type { SaveStatus } from "./use-day";

/** Save status, always visible and announced to screen readers. */
function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry: () => void }) {
  const t = useTranslations("today");
  const tCommon = useTranslations("common");
  return (
    <p
      aria-live="polite"
      className="inline-flex items-center gap-1.5 text-sm text-muted max-[379px]:text-xs"
    >
      {status === "saving" ? (
        <>
          <Loader2 aria-hidden className="size-4 animate-spin" />
          {t("saving")}
        </>
      ) : status === "conflict" ? (
        <>
          <RefreshCcw aria-hidden className="size-4" />
          {t("conflict")}
        </>
      ) : status === "error" ? (
        <>
          <CloudAlert aria-hidden className="size-4" />
          {t("syncError")}
          <button
            type="button"
            onClick={onRetry}
            className="font-semibold text-text underline underline-offset-4"
          >
            {tCommon("retry")}
          </button>
        </>
      ) : (
        <>
          <CloudCheck aria-hidden className="size-4" />
          {t("synced")}
        </>
      )}
    </p>
  );
}

/** The "Hoje" title, save status, "Calorias" and "Editar meta". */
export function DayHeader({
  status,
  onRetry,
  kcalOn,
  onKcalChange,
}: {
  status: SaveStatus;
  onRetry: () => void;
  kcalOn: boolean;
  onKcalChange: (next: boolean) => void;
}) {
  const t = useTranslations("today");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h1 className="text-2xl font-semibold lg:text-3xl">{t("title")}</h1>
      {/* Phones: the preferences as a pencil beside the title (the text is its accessible name),
          so the save status and "Calorias" fit on one line */}
      <Button asChild variant="ghost" size="sm" className="size-11 px-0 sm:hidden">
        <Link href="/conta/preferencias">
          <Pencil aria-hidden />
          <span className="sr-only">{t("editGoal")}</span>
        </Link>
      </Button>
      <div className="flex w-full flex-wrap items-center gap-x-1 sm:w-auto sm:gap-x-2">
        <SaveIndicator status={status} onRetry={onRetry} />
        <label className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-2 text-sm font-semibold transition-colors duration-200 hover:bg-primary-soft sm:ml-0 sm:px-3">
          <Switch checked={kcalOn} onCheckedChange={onKcalChange} />
          {t("kcalToggle")}
        </label>
        <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
          <Link href="/conta/preferencias">
            <Pencil aria-hidden />
            {t("editGoal")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
