"use client";

import { X } from "lucide-react";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { FoodPicker } from "@/components/food-picker/food-picker";
import { FilterChips } from "@/components/protein/chips";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { foodNameById } from "@/content/catalog";
import type { Food } from "@/domain/food";
import type { Equipment } from "@/domain/preferences";
import { RECIPE_MAX_CHOSEN } from "@/domain/recipe-base";
import { MAX_MINUTES_OPTIONS, isMaxMinutes, type MaxMinutes } from "@/domain/recipe-options";
import { EquipmentPicker } from "./equipment-picker";
import { ProteinTargetField, type ProteinTarget } from "./protein-target";

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** The foods the person has: closed until they want to choose, since the app picks well alone. */
function Foods({
  selected,
  onChange,
  pickable,
  light,
}: {
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  pickable: readonly Food[];
  light: boolean;
}) {
  const t = useTranslations("recipes.form");
  const locale = useLocale();
  const [picking, setPicking] = useState(false);
  return (
    <Group title={t("foods")}>
      <p className="text-sm text-muted">
        {t("pickHint", { max: RECIPE_MAX_CHOSEN })}
        {picking && light ? ` ${t("pickHintLight")}` : null}
      </p>
      {selected.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={t("chosen")}>
          {selected.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onChange(selected.filter((x) => x !== id))}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-primary px-3.5 text-sm font-semibold text-on-primary"
                aria-label={t("removeFood", { food: foodNameById(id, locale) })}
              >
                {foodNameById(id, locale)}
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {picking ? (
        <FoodPicker
          foods={pickable}
          selected={selected}
          onChange={(next) => onChange(next.slice(0, RECIPE_MAX_CHOSEN))}
          max={RECIPE_MAX_CHOSEN}
          status={
            <p className="text-muted tabular">
              {t("foodsCount", { count: selected.length, max: RECIPE_MAX_CHOSEN })}
            </p>
          }
        />
      ) : (
        <Button variant="secondary" className="self-start" onClick={() => setPicking(true)}>
          {t("pickFoods")}
        </Button>
      )}
    </Group>
  );
}

/**
 * "Ajustar": everything a recipe can take beyond the meal, in one sheet and already filled in with
 * the person's preferences. For the whole day, only what applies to every recipe (`single` null).
 */
export function RecipeAdjust({
  open,
  onOpenChange,
  minutes,
  onMinutesChange,
  servings,
  onServingsChange,
  equipment,
  onEquipmentChange,
  profileEquipment,
  single,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  minutes: MaxMinutes;
  onMinutesChange: (minutes: MaxMinutes) => void;
  servings: number;
  onServingsChange: (servings: number) => void;
  equipment: Equipment[];
  onEquipmentChange: (equipment: Equipment[]) => void;
  profileEquipment: Equipment[];
  single: {
    protein: ProteinTarget;
    mealTarget: number;
    selected: readonly string[];
    onSelectedChange: (selected: string[]) => void;
    /** The foods the picker shows (for a light meal, only light-meal foods). */
    pickable: readonly Food[];
    light: boolean;
  } | null;
}) {
  const t = useTranslations("recipes.form");
  const tc = useTranslations("common");
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("adjust")}
      showTitle
      closeLabel={tc("close")}
      className="bg-bg"
    >
      <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
          <div className="flex flex-col gap-7 overflow-y-auto overscroll-contain px-4 pt-1 pb-6">
            <Group title={t("time")}>
              <FilterChips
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
            </Group>
            <Group title={t("servings")}>
              <FilterChips
                label={t("servings")}
                options={["1", "2", "3", "4"].map((s) => ({ value: s, label: s }))}
                selected={[String(servings)]}
                onChange={(next) => next[0] && onServingsChange(Number(next[0]))}
              />
            </Group>
            {single ? (
              <>
                <Foods
                  selected={single.selected}
                  onChange={single.onSelectedChange}
                  pickable={single.pickable}
                  light={single.light}
                />
                <Group title={t("protein")}>
                  <ProteinTargetField value={single.protein} mealTarget={single.mealTarget} />
                </Group>
              </>
            ) : null}
            <Group title={t("equipment")}>
              <EquipmentPicker
                value={equipment}
                onChange={onEquipmentChange}
                profileEquipment={profileEquipment}
              />
            </Group>
          </div>
        </MotionConfig>
      </LazyMotion>
      <div className="border-t border-border px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <Button className="w-full" onClick={() => onOpenChange(false)}>
          {t("adjustDone")}
        </Button>
      </div>
    </BottomSheet>
  );
}
