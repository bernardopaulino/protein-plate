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
import { clampTarget, roundedMealTarget, typedTarget } from "./recipe-request";

/**
 * Protein per serving: the meal's goal (`value` null) or a custom one, which starts at that goal
 * rounded to the buttons' step. The field can be half-typed (empty, out of bounds) without changing
 * the value; it is corrected on blur.
 */
export function ProteinTargetField({
  value,
  onChange,
  mealTarget,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  mealTarget: number;
}) {
  const t = useTranslations("recipes.form");
  const lang = HTML_LANG[useLocale()];
  const [text, setText] = useState(String(value ?? ""));
  const set = (grams: number) => {
    const next = clampTarget(grams);
    setText(String(next));
    onChange(next);
  };
  const options = [
    {
      custom: false,
      title: t("proteinMeal"),
      hint: t("proteinMealHint", { grams: formatProtein(mealTarget, lang) }),
    },
    { custom: true, title: t("proteinCustom"), hint: t("proteinCustomHint") },
  ];

  return (
    <div>
      <RadioGroup
        aria-label={t("protein")}
        value={value !== null}
        onValueChange={(custom) => (custom ? set(roundedMealTarget(mealTarget)) : onChange(null))}
        className="grid gap-2 sm:grid-cols-2"
      >
        {options.map((option) => {
          const on = option.custom === (value !== null);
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
      {value !== null ? (
        <div className="mt-4">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="icon"
              aria-label={t("proteinLess")}
              disabled={value <= RECIPE_TARGET.min}
              onClick={() => set(value - RECIPE_TARGET.step)}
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
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  const typed = typedTarget(e.target.value);
                  if (typed !== null) onChange(typed);
                }}
                onBlur={() => set(Number(text))}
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
              variant="secondary"
              size="icon"
              aria-label={t("proteinMore")}
              disabled={value >= RECIPE_TARGET.max}
              onClick={() => set(value + RECIPE_TARGET.step)}
            >
              <Plus aria-hidden />
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted">
            {t("proteinNote", { min: RECIPE_TARGET.min, max: RECIPE_TARGET.max })}
          </p>
        </div>
      ) : null}
    </div>
  );
}
