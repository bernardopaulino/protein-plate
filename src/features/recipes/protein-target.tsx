"use client";

import { Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatProtein } from "@/domain/protein";
import { RECIPE_TARGET } from "@/domain/recipe-options";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { clampTarget, roundedMealTarget, typedTarget } from "./recipe-form-state";

/**
 * A proteína por dose: a meta da refeição (por defeito) ou um valor à escolha. O texto do campo
 * pode estar a meio (vazio, fora dos limites) sem mudar o valor; ao sair, corrige-se.
 */
export function useProteinTarget(mealTarget: number, initialTarget: number | null) {
  const [custom, setCustom] = useState(initialTarget !== null);
  const [target, setTarget] = useState(() =>
    clampTarget(initialTarget ?? roundedMealTarget(mealTarget)),
  );
  const [text, setText] = useState(String(target));
  const set = (value: number) => {
    const next = clampTarget(value);
    setTarget(next);
    setText(String(next));
  };
  return {
    custom,
    target,
    text,
    /** A proteína à escolha começa na meta da refeição, arredondada ao passo dos botões. */
    choose(nextCustom: boolean) {
      if (nextCustom && !custom) set(roundedMealTarget(mealTarget));
      setCustom(nextCustom);
    },
    step(delta: number) {
      set(target + delta);
    },
    type(next: string) {
      setText(next);
      const value = typedTarget(next);
      if (value !== null) setTarget(value);
    },
    commit() {
      set(Number(text));
    },
  };
}

export type ProteinTarget = ReturnType<typeof useProteinTarget>;

export function ProteinTargetField({
  value,
  mealTarget,
}: {
  value: ProteinTarget;
  mealTarget: number;
}) {
  const t = useTranslations("recipes.form");
  const lang = HTML_LANG[useLocale() as Locale];
  const options = [
    {
      custom: false,
      title: t("proteinMeal"),
      hint: t("proteinMealHint", { grams: formatProtein(mealTarget, lang) }),
    },
    { custom: true, title: t("proteinCustom"), hint: t("proteinCustomHint") },
  ];

  return (
    <fieldset className="min-w-0 border-t-2 border-text pt-4 [&>legend]:float-left [&>legend]:mb-3 [&>legend]:w-full [&>legend]:px-0 [&>legend~*]:clear-both">
      <legend className="px-1 font-display text-lg font-bold">{t("protein")}</legend>
      <div role="radiogroup" aria-label={t("protein")} className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const on = value.custom === option.custom;
          return (
            <button
              key={String(option.custom)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => value.choose(option.custom)}
              className={cn(
                "flex min-h-14 flex-col justify-center rounded-card border-2 px-4 py-2 text-left transition-colors duration-200",
                on ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50",
              )}
            >
              <span className="font-semibold">{option.title}</span>
              <span className="text-sm text-muted">{option.hint}</span>
            </button>
          );
        })}
      </div>
      {value.custom ? (
        <div className="mt-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={t("proteinLess")}
              disabled={value.target <= RECIPE_TARGET.min}
              onClick={() => value.step(-RECIPE_TARGET.step)}
            >
              <Minus aria-hidden />
            </Button>
            <label className="relative">
              <span className="sr-only">{t("proteinValue")}</span>
              <input
                type="number"
                inputMode="numeric"
                min={RECIPE_TARGET.min}
                max={RECIPE_TARGET.max}
                step={1}
                value={value.text}
                onChange={(e) => value.type(e.target.value)}
                onBlur={() => value.commit()}
                className="h-14 w-28 rounded-card border-2 border-border bg-surface pr-9 pl-4 font-display text-2xl font-bold tabular outline-none focus:border-primary"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted"
              >
                g
              </span>
            </label>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={t("proteinMore")}
              disabled={value.target >= RECIPE_TARGET.max}
              onClick={() => value.step(RECIPE_TARGET.step)}
            >
              <Plus aria-hidden />
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted">
            {t("proteinNote", { min: RECIPE_TARGET.min, max: RECIPE_TARGET.max })}
          </p>
        </div>
      ) : null}
    </fieldset>
  );
}
