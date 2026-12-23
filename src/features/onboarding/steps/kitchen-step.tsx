"use client";

import { RadioGroup } from "@base-ui/react/radio-group";
import { useTranslations } from "next-intl";
import { EQUIPMENT } from "@/domain/preferences";
import { MAX_MINUTES_OPTIONS } from "@/domain/recipe-options";
import { OptionCard } from "@/components/option-card";
import type { UiIconName } from "@/components/ui-icon";
import { Section, StepHeader, type StepProps } from "./step-parts";

/* ------------------------------------------------------------------ 5. Kitchen */

const TIME_ICONS: Record<number, UiIconName> = {
  10: "equipment:microwave",
  20: "equipment:stove",
  30: "equipment:oven",
  45: "misc:sparkles",
};

export function KitchenStep({ draft, update }: StepProps) {
  const t = useTranslations("onboarding.kitchen");
  return (
    <div>
      <StepHeader title={t("title")} lead={t("lead")} />
      <Section title={t("time")}>
        <RadioGroup
          aria-label={t("time")}
          value={draft.cookMinutes}
          onValueChange={(cookMinutes) => update({ cookMinutes })}
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {MAX_MINUTES_OPTIONS.map((minutes) => (
            <OptionCard
              key={minutes}
              compact
              selected={draft.cookMinutes === minutes}
              role="radio"
              value={minutes}
              icon={TIME_ICONS[minutes]}
              title={t(`times.${minutes}`)}
              detail={t("minutes", { minutes })}
            />
          ))}
        </RadioGroup>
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
                icon={`equipment:${item}`}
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
