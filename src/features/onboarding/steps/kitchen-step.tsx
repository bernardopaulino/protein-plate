"use client";

import { useTranslations } from "next-intl";
import { UI_IMAGES } from "@/content/food-images.generated";
import { EQUIPMENT } from "@/domain/preferences";
import { MAX_MINUTES_OPTIONS } from "@/domain/recipe-options";
import { OptionCard } from "@/components/option-card";
import { Section, StepHeader, type StepProps } from "./step-parts";

/* ------------------------------------------------------------------ 5. Kitchen */

const TIME_IMAGES: Record<number, string | undefined> = {
  10: UI_IMAGES["equipment:microwave"],
  20: UI_IMAGES["equipment:stove"],
  30: UI_IMAGES["equipment:oven"],
  45: UI_IMAGES["misc:sparkles"],
};

export function KitchenStep({ draft, update }: StepProps) {
  const t = useTranslations("onboarding.kitchen");
  return (
    <div>
      <StepHeader title={t("title")} lead={t("lead")} />
      <Section title={t("time")}>
        <div
          role="radiogroup"
          aria-label={t("time")}
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {MAX_MINUTES_OPTIONS.map((minutes) => (
            <OptionCard
              key={minutes}
              compact
              selected={draft.cookMinutes === minutes}
              onSelect={() => update({ cookMinutes: minutes })}
              image={TIME_IMAGES[minutes]}
              title={t(`times.${minutes}`)}
              detail={t("minutes", { minutes })}
            />
          ))}
        </div>
      </Section>
      <Section title={t("equipment")}>
        <div
          role="group"
          aria-label={t("equipment")}
          className="grid grid-cols-2 gap-3 lg:grid-cols-3"
        >
          {EQUIPMENT.map((item) => {
            const on = draft.equipment.includes(item);
            return (
              <OptionCard
                key={item}
                role="checkbox"
                compact
                selected={on}
                onSelect={() =>
                  update({
                    equipment: on
                      ? draft.equipment.filter((e) => e !== item)
                      : EQUIPMENT.filter((e) => e === item || draft.equipment.includes(e)),
                  })
                }
                image={UI_IMAGES[`equipment:${item}`]}
                title={t(`equipmentNames.${item}`)}
              />
            );
          })}
        </div>
        {draft.equipment.length === 0 ? (
          <p role="alert" className="mt-2 text-sm font-semibold">
            {t("equipmentMin")}
          </p>
        ) : null}
      </Section>
    </div>
  );
}
