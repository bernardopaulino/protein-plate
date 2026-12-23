"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatProtein } from "@/domain/protein";
import { RECIPE_TARGET } from "@/domain/recipe-options";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { clampTarget, roundedMealTarget, typedTarget } from "./recipe-form-state";

/**
 * Protein per serving: the meal's goal (by default) or a custom value. The field text can be
 * half-typed (empty, out of bounds) without changing the value; it is corrected on blur.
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
    /** The custom protein starts at the meal's goal, rounded to the buttons' step. */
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
  const lang = HTML_LANG[useLocale()];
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
      <RadioGroup
        aria-label={t("protein")}
        value={value.custom}
        onValueChange={(custom) => value.choose(custom)}
        className="mt-2 grid gap-2 sm:grid-cols-2"
      >
        {options.map((option) => {
          const on = value.custom === option.custom;
          return (
            <Radio.Root
              key={String(option.custom)}
              value={option.custom}
              className={cn(
                "flex min-h-14 cursor-default flex-col justify-center rounded-card border-2 px-4 py-2 text-left transition-colors duration-200 select-none",
                on ? "border-primary bg-primary-soft" : "border-border hover:border-primary/50",
              )}
            >
              <span className="font-semibold">{option.title}</span>
              <span className="text-sm text-muted">{option.hint}</span>
            </Radio.Root>
          );
        })}
      </RadioGroup>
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
              <Input
                scale="lg"
                type="number"
                inputMode="numeric"
                min={RECIPE_TARGET.min}
                max={RECIPE_TARGET.max}
                step={1}
                value={value.text}
                onChange={(e) => value.type(e.target.value)}
                onBlur={() => value.commit()}
                className="w-28 pr-9 font-display"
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
