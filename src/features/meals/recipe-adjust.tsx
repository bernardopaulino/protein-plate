"use client";

import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { FilterChips } from "@/components/protein/chips";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import type { Equipment } from "@/domain/preferences";
import { MAX_MINUTES_OPTIONS, isMaxMinutes } from "@/domain/recipe-options";
import { EquipmentPicker } from "./equipment-picker";
import { ProteinTargetField } from "./protein-target";
import type { RecipeOptions } from "./recipe-request";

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

/**
 * "Ajustar": how a meal's recipe should be, in one sheet and already filled in with the person's
 * preferences. The foods aren't here: they are the meal's own.
 */
export function RecipeAdjust({
  open,
  onOpenChange,
  options,
  onChange,
  mealTarget,
  profileEquipment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: RecipeOptions;
  onChange: (options: RecipeOptions) => void;
  mealTarget: number;
  profileEquipment: Equipment[];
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
      <div className="flex flex-col gap-7 overflow-y-auto overscroll-contain px-4 pt-1 pb-6">
        <Group title={t("time")}>
          <FilterChips
            label={t("time")}
            options={MAX_MINUTES_OPTIONS.map((m) => ({
              value: String(m),
              label: t("minutes", { minutes: m }),
            }))}
            selected={[String(options.minutes)]}
            onChange={(next) => {
              const minutes = Number(next[0]);
              if (isMaxMinutes(minutes)) onChange({ ...options, minutes });
            }}
          />
        </Group>
        <Group title={t("servings")}>
          <FilterChips
            label={t("servings")}
            options={["1", "2", "3", "4"].map((s) => ({ value: s, label: s }))}
            selected={[String(options.servings)]}
            onChange={(next) => next[0] && onChange({ ...options, servings: Number(next[0]) })}
          />
        </Group>
        <Group title={t("protein")}>
          <ProteinTargetField
            value={options.targetG}
            onChange={(targetG) => onChange({ ...options, targetG })}
            mealTarget={mealTarget}
          />
        </Group>
        <Group title={t("equipment")}>
          <EquipmentPicker
            value={options.equipment}
            onChange={(equipment) => onChange({ ...options, equipment })}
            profileEquipment={profileEquipment}
          />
        </Group>
      </div>
      <div className="border-t border-border px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <Button className="w-full" onClick={() => onOpenChange(false)}>
          {t("adjustDone")}
        </Button>
      </div>
    </BottomSheet>
  );
}
