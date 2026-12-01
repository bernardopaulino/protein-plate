"use client";

import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { SectorGlyph } from "@/components/wheel/sector-glyph";
import { cn } from "@/lib/cn";
import { STEPS } from "./draft";

/** O passo atual (símbolo, "Passo 2 de 6") e a barra de progresso com o nome dos passos. */
export function ProgressHeader({
  index,
  onBack,
  title,
}: {
  index: number;
  onBack: (() => void) | null;
  title: string;
}) {
  const t = useTranslations("onboarding");
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2.5 text-sm font-semibold text-muted">
          <SectorGlyph
            parts={STEPS.length}
            filled={STEPS.slice(0, index + 1).map((_, i) => i)}
            className="size-6"
          />
          {title} · {t("stepOf", { step: index + 1, total: STEPS.length })}
        </p>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-11 rounded-full px-3 text-sm font-semibold text-primary md:hidden"
          >
            {t("back")}
          </button>
        ) : null}
      </div>
      <ol className="mt-3 grid grid-cols-6 gap-1.5" aria-label={title}>
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-col gap-1.5">
            <span className="relative block h-1.5 overflow-hidden rounded-full bg-track">
              <m.span
                className="absolute inset-y-0 left-0 rounded-full bg-primary"
                initial={false}
                animate={{ width: i <= index ? "100%" : "0%" }}
                transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              />
            </span>
            <span
              className={cn(
                "hidden text-xs font-semibold sm:block",
                i === index ? "text-text" : "text-muted",
              )}
              aria-current={i === index ? "step" : undefined}
            >
              {t(`steps.${s}`)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Barra de ações fixa em baixo (o polegar chega lá): voltar e continuar/gravar. */
export function ActionBar({
  onBack,
  onNext,
  disabled,
  saving,
  isSummary,
  edit,
}: {
  onBack: (() => void) | null;
  onNext: () => void;
  disabled: boolean;
  saving: boolean;
  isSummary: boolean;
  edit: boolean;
}) {
  const t = useTranslations("onboarding");
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 xl:max-w-4xl">
        {onBack ? (
          <Button variant="secondary" size="lg" onClick={onBack} className="px-5">
            <ArrowLeft aria-hidden />
            <span className="sr-only sm:not-sr-only">{t("back")}</span>
          </Button>
        ) : null}
        <Button size="lg" className="flex-1" disabled={disabled} onClick={onNext}>
          {saving ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {isSummary
            ? saving
              ? t("summary.saving")
              : edit
                ? t("summary.save")
                : t("summary.submit")
            : t("next")}
          {!isSummary ? <ArrowRight aria-hidden /> : null}
        </Button>
      </div>
    </div>
  );
}
