"use client";

import { RadioGroup } from "@base-ui/react/radio-group";
import { useTranslations } from "next-intl";
import { ALLERGENS } from "@/domain/food";
import { DIETS, allowedFoods } from "@/domain/preferences";
import { CATALOG } from "@/content/catalog";
import { OptionCard } from "@/components/option-card";
import { HealthConsent, Section, StepHeader, type StepProps } from "./step-parts";

/* ------------------------------------------------------------------ 3. Restrictions */

/** `last`: the welcome form ends here (foods and kitchen come later, in the preferences). */
export function RestrictionsStep({ draft, update, last = false }: StepProps & { last?: boolean }) {
  const t = useTranslations("onboarding.restrictions");
  const tc = useTranslations("onboarding.consent");
  const excluded = CATALOG.length - allowedFoods(CATALOG, draft).length;

  return (
    <div>
      <StepHeader title={t("title")} lead={t("lead")} />
      <Section title={t("diet")}>
        <RadioGroup
          aria-label={t("diet")}
          value={draft.diet}
          onValueChange={(diet) => update({ diet })}
          className="grid gap-3 sm:grid-cols-2"
        >
          {DIETS.map((diet) => (
            <OptionCard
              key={diet}
              selected={draft.diet === diet}
              role="radio"
              value={diet}
              icon={`diet:${diet}`}
              title={t(`diets.${diet}.label`)}
              detail={t(`diets.${diet}.detail`)}
            />
          ))}
        </RadioGroup>
      </Section>

      <Section title={t("allergies")} hint={t("allergiesHint")}>
        <div
          role="group"
          aria-label={t("allergies")}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
        >
          {ALLERGENS.map((allergen) => {
            const on = draft.allergies.includes(allergen);
            return (
              <OptionCard
                key={allergen}
                role="checkbox"
                compact
                selected={on}
                onSelect={() =>
                  update({
                    allergies: on
                      ? draft.allergies.filter((a) => a !== allergen)
                      : ALLERGENS.filter((a) => a === allergen || draft.allergies.includes(a)),
                  })
                }
                icon={`allergy:${allergen}`}
                title={t(`allergyNames.${allergen}`)}
              />
            );
          })}
        </div>
        <p aria-live="polite" className="mt-3 text-sm font-semibold text-muted">
          {t("excluded", { count: excluded })}
        </p>
        <p className="mt-1 text-sm text-muted">{t("safety")}</p>
        {draft.allergies.length > 0 ? (
          <HealthConsent
            checked={draft.healthConsent}
            onChange={(healthConsent) => update({ healthConsent })}
            label={tc("allergies")}
            note={draft.healthConsent ? tc("allergiesOn") : tc("allergiesOff")}
          />
        ) : null}
      </Section>
      {last ? <p className="mt-7 text-sm text-muted">{t("laterNote")}</p> : null}
    </div>
  );
}
