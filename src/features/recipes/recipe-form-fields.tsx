"use client";

import { ChevronDown, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { FilterChips } from "@/components/protein/chips";
import { Button } from "@/components/ui/button";
import { foodNameById } from "@/content/catalog";
import type { Food } from "@/domain/food";
import type { Meal } from "@/domain/meals";
import type { Equipment } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { MAX_MINUTES_OPTIONS, isMaxMinutes, type MaxMinutes } from "@/domain/recipe-options";
import { FoodPicker } from "@/components/food-picker/food-picker";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { EquipmentSummary } from "./equipment-picker";

/* The parts of the "Nova receita" form (recipe-form.tsx) that don't need the whole state. */

/** The foods: by default the app picks; "Escolher alimentos" opens the picker. */
export function RecipeFoodsField({
  headingId,
  picking,
  onPickingChange,
  selected,
  onSelectedChange,
  pickable,
  light,
}: {
  headingId: string;
  picking: boolean;
  onPickingChange: (picking: boolean) => void;
  selected: string[];
  onSelectedChange: (selected: string[]) => void;
  /** The foods the picker shows (for a light meal, only light-meal foods) */
  pickable: readonly Food[];
  light: boolean;
}) {
  const t = useTranslations("recipes.form");
  const locale = useLocale();

  return (
    <section aria-labelledby={headingId} className="border-t-2 border-text pt-4">
      <h2 id={headingId} className="font-display text-lg font-bold">
        {t("foods")}
      </h2>
      {!picking ? (
        <div className="mt-2 flex flex-col gap-3">
          <p className="flex gap-2 text-muted">
            <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            {t("autoFoods")}
          </p>
          <Button
            type="button"
            variant="secondary"
            className="h-auto min-h-11 self-start py-2 text-left whitespace-normal"
            onClick={() => onPickingChange(true)}
          >
            {t("pickFoods")}
          </Button>
        </div>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-muted">
            {t("pickHint", { max: RECIPE_MAX_CHOSEN })}
            {light ? ` ${t("pickHintLight")}` : null}
          </p>
          {selected.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("chosen")}>
              {selected.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelectedChange(selected.filter((x) => x !== id))}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-on-primary"
                    aria-label={t("removeFood", {
                      food: foodNameById(id, locale),
                    })}
                  >
                    {foodNameById(id, locale)}
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4">
            <FoodPicker
              foods={pickable}
              selected={selected}
              onChange={(next) => onSelectedChange(next.slice(0, RECIPE_MAX_CHOSEN))}
              max={RECIPE_MAX_CHOSEN}
              stickyClassName="top-16"
              status={
                <p className="text-muted tabular">
                  {t("foodsCount", { count: selected.length, max: RECIPE_MAX_CHOSEN })}
                </p>
              }
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            className="mt-3 h-auto min-h-11 py-2 text-left whitespace-normal"
            onClick={() => {
              onPickingChange(false);
              onSelectedChange([]);
            }}
          >
            {t("autoInstead")}
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * "Mais opções": everything beyond the meal (protein, equipment, foods, time, servings), closed by
 * default so a recipe is one tap away; the summary line says what will be used. Opens by itself
 * when the person arrives with something already chosen (foods from "O meu dia", "Gerar outra").
 */
export function MoreOptions({
  id,
  minutes,
  servings,
  defaultOpen,
  children,
}: {
  id: string;
  minutes: MaxMinutes;
  servings: number;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("recipes.form");
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-y border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-14 w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="font-display text-lg font-bold">{t("more")}</span>
          <span className="block text-sm text-muted">
            {t("moreSummary", { minutes, servings })}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn("size-5 transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-5 border-t border-border py-5">
        {children}
      </div>
    </div>
  );
}

/** Time and servings, prefilled with what the person said in the preferences. */
export function TimeAndServingsFields({
  minutes,
  onMinutesChange,
  servings,
  onServingsChange,
}: {
  minutes: MaxMinutes;
  onMinutesChange: (minutes: MaxMinutes) => void;
  servings: number;
  onServingsChange: (servings: number) => void;
}) {
  const t = useTranslations("recipes.form");
  return (
    <div className="grid gap-5 border-t-2 border-text pt-4 sm:grid-cols-2">
      <fieldset className="min-w-0">
        <legend className="font-semibold">{t("time")}</legend>
        <FilterChips
          className="mt-2"
          label={t("time")}
          options={MAX_MINUTES_OPTIONS.map((m) => ({
            value: String(m),
            label: t("minutes", { minutes: m }),
          }))}
          selected={[String(minutes)]}
          onChange={(next) => {
            const value = Number(next[0]);
            if (isMaxMinutes(value)) onMinutesChange(value);
          }}
        />
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="font-semibold">{t("servings")}</legend>
        <FilterChips
          className="mt-2"
          label={t("servings")}
          options={["1", "2", "3", "4"].map((s) => ({ value: s, label: s }))}
          selected={[String(servings)]}
          onChange={(next) => next[0] && onServingsChange(Number(next[0]))}
        />
      </fieldset>
    </div>
  );
}

/** The request summary (desktop only, beside the form). */
export function RecipeSummary({
  meal,
  customTarget,
  proteinPerServing,
  equipment,
  chosenCount,
  minutes,
  servings,
}: {
  meal: Meal;
  customTarget: boolean;
  proteinPerServing: number;
  equipment: Equipment[];
  /** Foods chosen by the person; 0 = the app picks */
  chosenCount: number;
  minutes: MaxMinutes;
  servings: number;
}) {
  const t = useTranslations("recipes.form");
  const tm = useTranslations("meals");
  const lang = HTML_LANG[useLocale()];

  return (
    <div className="hidden rounded-card border border-border bg-surface p-5 lg:block">
      <p className="font-display text-lg font-bold">{t("summary")}</p>
      <dl className="mt-3 flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t("meal")}</dt>
          <dd className="text-right font-semibold">{tm(meal)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t("summaryTarget")}</dt>
          <dd className="font-semibold tabular">
            {customTarget ? "" : "≈ "}
            {formatProtein(proteinPerServing, lang)} g
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t("summaryEquipment")}</dt>
          <dd className="text-right font-semibold">
            <EquipmentSummary value={equipment} />
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t("foods")}</dt>
          <dd className="text-right font-semibold">
            {chosenCount > 0 ? t("summaryChosen", { count: chosenCount }) : t("summaryAuto")}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">{t("more")}</dt>
          <dd className="text-right font-semibold">{t("moreSummary", { minutes, servings })}</dd>
        </div>
      </dl>
    </div>
  );
}
