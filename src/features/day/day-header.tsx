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
    <p aria-live="polite" className="inline-flex items-center gap-1.5 text-sm text-muted">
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
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-extrabold lg:text-3xl">{t("title")}</h1>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <SaveIndicator status={status} onRetry={onRetry} />
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors duration-200 hover:bg-primary-soft">
          <Switch checked={kcalOn} onCheckedChange={onKcalChange} />
          {t("kcalToggle")}
        </label>
        <Button asChild variant="ghost" size="sm">
          <Link href="/conta/preferencias">
            <Pencil aria-hidden />
            {t("editGoal")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
