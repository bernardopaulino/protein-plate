"use client";

import { RadioGroup } from "@base-ui/react/radio-group";
import { useTranslations } from "next-intl";
import { UiIcon } from "@/components/ui-icon";
import { useId } from "react";
import { INTENSITY_KEYS, MANUAL_TARGET_LIMITS } from "@/domain/goal";
import { goalState } from "../draft";
import { OptionCard } from "@/components/option-card";
import { Input } from "@/components/ui/input";
import { AnimatedNumber } from "../ui";
import { HealthConsent, Section, StepHeader, type StepProps } from "./step-parts";

/* ------------------------------------------------------------------ 1. Goal */

export function GoalStep({ draft, update }: StepProps) {
  const t = useTranslations("onboarding.goal");
  const ti = useTranslations("intensity");
  const td = useTranslations("disclaimer");
  const tc = useTranslations("onboarding.consent");
  const ids = { weight: useId(), manual: useId(), hint: useId() };
  const goal = goalState(draft);
  const showWeightError = draft.weightText.trim() !== "" && !goal.weightOk;
  const showManualError = draft.manualText.trim() !== "" && !goal.manualOk;

  return (
    <div>
      <StepHeader
        title={t(draft.manual ? "manualTitle" : "title")}
        lead={t(draft.manual ? "manualLead" : "lead")}
      />

      {/* The result stays in view: it updates as the person types */}
      <div className="mb-6 flex items-center gap-4 rounded-card bg-primary-soft p-5">
        <UiIcon name={"misc:target"} />
        <div aria-live="polite">
          <p className="text-sm font-semibold text-muted">{t("result")}</p>
          <p className="font-display text-[2.75rem] leading-none font-semibold text-primary">
            {goal.target !== null ? <AnimatedNumber value={goal.target} /> : "—"}
            <span className="ml-1 text-xl font-bold">g</span>
          </p>
          <p className="text-sm text-muted">{t("perDay")}</p>
        </div>
      </div>

      {draft.manual ? (
        <div>
          <label htmlFor={ids.manual} className="font-semibold">
            {t("manualLabel")}
          </label>
          <div className="relative mt-2">
            <Input
              scale="lg"
              id={ids.manual}
              inputMode="numeric"
              autoComplete="off"
              value={draft.manualText}
              onChange={(e) => update({ manualText: e.target.value })}
              aria-invalid={showManualError}
              aria-describedby={ids.hint}
              placeholder={`${MANUAL_TARGET_LIMITS.min}–${MANUAL_TARGET_LIMITS.max}`}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-lg font-semibold text-muted">
              g
            </span>
          </div>
          <p
            id={ids.hint}
            className="mt-1 min-h-5 text-sm"
            role={showManualError ? "alert" : undefined}
          >
            {showManualError ? t("manualInvalid") : ""}
          </p>
        </div>
      ) : (
        <div>
          <label htmlFor={ids.weight} className="font-semibold">
            {t("weightLabel")}
          </label>
          <div className="relative mt-2">
            <Input
              scale="lg"
              id={ids.weight}
              inputMode="decimal"
              autoComplete="off"
              value={draft.weightText}
              onChange={(e) => update({ weightText: e.target.value, weightConfirmed: false })}
              aria-invalid={showWeightError}
              aria-describedby={ids.hint}
              placeholder="70"
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-lg font-semibold text-muted">
              {t("unit")}
            </span>
          </div>
          <div id={ids.hint} className="mt-1 min-h-5 text-sm">
            {showWeightError ? <p role="alert">{t("invalid")}</p> : null}
            {goal.needsConfirm ? (
              <label className="mt-2 flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={draft.weightConfirmed}
                  onChange={(e) => update({ weightConfirmed: e.target.checked })}
                  className="size-5 accent-[var(--primary)]"
                />
                <span>
                  {t("confirm")} <span className="text-muted">({t("confirmHint")})</span>
                </span>
              </label>
            ) : null}
          </div>
          {goal.weightOk ? (
            <HealthConsent
              checked={draft.healthConsent}
              onChange={(healthConsent) => update({ healthConsent })}
              label={tc("weight")}
              note={draft.healthConsent ? tc("weightOn") : tc("weightOff")}
            />
          ) : null}
        </div>
      )}
      <button
        type="button"
        onClick={() => update({ manual: !draft.manual })}
        className="mt-1 min-h-11 font-semibold text-primary underline underline-offset-4"
      >
        {draft.manual ? t("weightToggle") : t("manualToggle")}
      </button>

      {!draft.manual ? (
        <Section title={t("intensityTitle")}>
          <RadioGroup
            aria-label={t("intensityTitle")}
            value={draft.intensity}
            onValueChange={(intensity) => update({ intensity })}
            className="grid gap-3 sm:grid-cols-2"
          >
            {INTENSITY_KEYS.map((key) => (
              <OptionCard
                key={key}
                selected={draft.intensity === key}
                role="radio"
                value={key}
                icon={`intensity:${key}`}
                title={ti(`${key}.label`)}
                detail={ti(`${key}.detail`)}
              />
            ))}
          </RadioGroup>
        </Section>
      ) : null}
      <p className="mt-6 text-sm text-muted">{td("health")}</p>
    </div>
  );
}
