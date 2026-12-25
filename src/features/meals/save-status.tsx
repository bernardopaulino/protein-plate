"use client";

import { CloudAlert, RefreshCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SaveStatus as Status } from "./use-day";

/**
 * Saving is silent (only announced to screen readers); it takes up space on the screen when there
 * is something to know: it failed, or the day changed elsewhere.
 */
export function SaveStatus({ status, onRetry }: { status: Status; onRetry: () => void }) {
  const t = useTranslations("mealsScreen");
  const tCommon = useTranslations("common");
  const quiet = status === "saved" || status === "saving";
  const Icon = status === "conflict" ? RefreshCcw : CloudAlert;
  return (
    <p
      role="status"
      className={quiet ? "sr-only" : "flex flex-wrap items-center gap-x-2 text-sm font-semibold"}
    >
      {quiet ? null : <Icon aria-hidden className="size-4 shrink-0" />}
      {status === "saved"
        ? t("synced")
        : status === "saving"
          ? t("saving")
          : status === "conflict"
            ? t("conflict")
            : t("syncError")}
      {status === "error" ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 underline underline-offset-4 hover:no-underline"
        >
          {tCommon("retry")}
        </button>
      ) : null}
    </p>
  );
}
