"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { ProteinNumber } from "@/components/protein/protein-number";
import { HeroChoices } from "@/components/ui/hero-choices";
import { defaultPortion, type Food } from "@/domain/food";
import { formatProtein, portionProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { AddToDay } from "./add-to-day";

/**
 * The number of a food's page and adding that portion to the day. The few foods with more than one
 * portion let the person pick it here, and the number follows.
 */
export function FoodPortion({ food }: { food: Food }) {
  const t = useTranslations("food");
  const locale = useLocale();
  const [portion, setPortion] = useState(() => defaultPortion(food));
  const label = portion.label[locale];
  const grams = `${formatProtein(portion.grams, HTML_LANG[locale])} g`;

  return (
    <>
      <p aria-live="polite" className="mt-5 flex flex-wrap items-baseline gap-x-3">
        <ProteinNumber
          value={portionProtein(food, portion.id)}
          className="text-[4.5rem] leading-none font-semibold tracking-[-0.05em]"
          unitClassName="ml-1.5 text-[0.36em] tracking-normal text-hero-muted"
        />
        <span className="text-lg text-hero-muted">
          {label === grams ? label : `${label} · ${grams}`}
        </span>
      </p>
      {food.portions.length > 1 ? (
        <HeroChoices
          aria-label={t("choosePortion")}
          options={food.portions.map((p) => ({ value: p.id, label: p.label[locale] }))}
          value={portion.id}
          onChange={(id) => setPortion(food.portions.find((p) => p.id === id) ?? portion)}
          className="mt-4"
        />
      ) : null}
      <AddToDay food={food} portionId={portion.id} />
    </>
  );
}
