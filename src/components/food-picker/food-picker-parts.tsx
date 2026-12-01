"use client";

import { Check, ChevronDown, Minus } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Illustration } from "@/components/illustration";
import { defaultPortionProtein, foodName } from "@/content/catalog";
import { UI_IMAGES } from "@/content/food-images.generated";
import type { Food } from "@/domain/food";
import { selectionOf, toggleAll, type FoodSubgroup, type Selection } from "@/domain/food-groups";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

// As peças do FoodPicker (food-picker.tsx)

/** Marca do grupo: tudo escolhido (visto), parte (traço) ou nada (círculo vazio). */
export function SelectionMark({ state }: { state: Selection }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200",
        state === "none" ? "border-border bg-surface" : "border-primary bg-primary text-on-primary",
      )}
    >
      {state === "all" ? (
        <Check className="size-4" strokeWidth={3} />
      ) : state === "some" ? (
        <Minus className="size-4" strokeWidth={3} />
      ) : null}
    </span>
  );
}

export function FoodChip({
  food,
  on,
  disabled,
  onToggle,
}: {
  food: Food;
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const locale = useLocale() as Locale;
  const lang = HTML_LANG[locale];
  const t = useTranslations("onboarding.foods");
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled && !on}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-left text-sm font-semibold transition-[border-color,background-color] duration-200 disabled:opacity-50",
        on
          ? "border-primary bg-primary-soft text-text"
          : "border-border bg-surface hover:border-primary/50",
      )}
    >
      {on ? <Check aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={3} /> : null}
      <span>{foodName(food, locale)}</span>
      {food.role === "protein" ? (
        <span className="font-normal text-muted tabular">
          {t("perPortionShort", { grams: formatProtein(defaultPortionProtein(food), lang) })}
        </span>
      ) : null}
    </button>
  );
}

export function SubgroupCard({
  id,
  foods,
  chosen,
  onChange,
  groupToggle,
  full,
}: {
  id: FoodSubgroup;
  foods: Food[];
  chosen: readonly string[];
  onChange: (next: string[]) => void;
  groupToggle: boolean;
  full: boolean;
}) {
  const t = useTranslations("onboarding.foods");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ids = foods.map((f) => f.id);
  const set = new Set(chosen);
  const state = selectionOf(ids, set);
  const count = ids.filter((x) => set.has(x)).length;
  const name = t(`subgroups.${id}`);

  const toggleFood = (foodId: string) =>
    onChange(set.has(foodId) ? chosen.filter((x) => x !== foodId) : [...chosen, foodId]);

  const header = (
    <>
      <Illustration src={UI_IMAGES[`group:${id}`]} size={44} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="leading-tight font-semibold">{name}</span>
        <span className="text-sm text-muted tabular">
          {count > 0
            ? t("groupCount", { count, total: ids.length })
            : t("groupSize", { total: ids.length })}
        </span>
      </span>
    </>
  );

  return (
    <li
      className={cn(
        "rounded-card border-2 bg-surface transition-[border-color,background-color] duration-200",
        state === "none" ? "border-border" : "border-primary bg-primary-soft/40",
      )}
    >
      <div className="flex items-center gap-1 p-2">
        {groupToggle ? (
          <m.button
            type="button"
            aria-pressed={state === "all" ? true : state === "some" ? "mixed" : false}
            aria-label={t("toggleGroup", { group: name })}
            onClick={() => onChange(toggleAll(chosen, ids))}
            whileTap={{ scale: 0.98 }}
            className="flex min-h-14 flex-1 items-center gap-3 rounded-2xl px-2 text-left"
          >
            {header}
            <SelectionMark state={state} />
          </m.button>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-14 flex-1 items-center gap-3 rounded-2xl px-2 text-left"
          >
            {header}
            <ChevronDown
              aria-hidden
              className={cn(
                "size-5 shrink-0 text-muted transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </button>
        )}
        {groupToggle ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-label={t(open ? "hideFoods" : "showFoods", { group: name })}
            onClick={() => setOpen((o) => !o)}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-track hover:text-text"
          >
            <ChevronDown
              aria-hidden
              className={cn("size-5 transition-transform duration-200", open && "rotate-180")}
            />
          </button>
        ) : null}
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <m.div
            id={panelId}
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <ul className="flex flex-wrap gap-2 px-3 pt-1 pb-3" aria-label={name}>
              {foods.map((food) => (
                <li key={food.id}>
                  <FoodChip
                    food={food}
                    on={set.has(food.id)}
                    disabled={full}
                    onToggle={() => toggleFood(food.id)}
                  />
                </li>
              ))}
            </ul>
          </m.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
