"use client";

import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { UiIcon } from "@/components/ui-icon";
import { SectorGlyph } from "@/components/wheel/sector-glyph";
import { cn } from "@/lib/cn";
import type { STEPS } from "./draft";

/** The current step (symbol, "Passo 2 de 3") and the progress bar with the step names. */
export function ProgressHeader({
  steps,
  index,
  onBack,
  title,
}: {
  steps: typeof STEPS;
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
            parts={steps.length}
            filled={steps.slice(0, index + 1).map((_, i) => i)}
            className="size-6"
          />
          {title} · {t("stepOf", { step: index + 1, total: steps.length })}
        </p>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-11 rounded-control px-3 text-sm font-semibold text-primary md:hidden"
          >
            {t("back")}
          </button>
        ) : null}
      </div>
      <ol
        className="mt-3 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        aria-label={title}
      >
        {steps.map((s, i) => (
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

export function StepHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold sm:text-[2.5rem] sm:leading-tight">{title}</h1>
      <p className="mt-2 text-muted">{lead}</p>
    </header>
  );
}

/** Action bar fixed at the bottom (within thumb reach): back and continue/save. */
export function ActionBar({
  onBack,
  onNext,
  disabled,
  saving,
  isLast,
}: {
  onBack: (() => void) | null;
  onNext: () => void;
  disabled: boolean;
  saving: boolean;
  /** The step that saves. */
  isLast: boolean;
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
          {isLast ? t(saving ? "saving" : "submit") : t("next")}
          {!isLast ? <ArrowRight aria-hidden /> : null}
        </Button>
      </div>
    </div>
  );
}

/** The "Tudo pronto!" screen before opening the day. */
export function DoneOverlay() {
  const t = useTranslations("onboarding");
  return (
    <m.div
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-bg/95 backdrop-blur"
    >
      <m.div
        initial={{ scale: 0.3, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 14 }}
      >
        <UiIcon name={"misc:done"} />
      </m.div>
      <m.p
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="font-display text-2xl font-semibold"
      >
        {t("done")}
      </m.p>
    </m.div>
  );
}
