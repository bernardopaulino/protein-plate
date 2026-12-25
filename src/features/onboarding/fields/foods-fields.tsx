"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { MIN_LIKED_PROTEINS, allowedFoods, proteinCount } from "@/domain/preferences";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { likedForDraft } from "../draft";
import { FoodPicker } from "@/components/food-picker/food-picker";
import type { FieldsProps } from "./field-parts";

/** The foods the person likes: whole groups, refined inside. */
export function FoodsFields({ draft, update }: FieldsProps) {
  const t = useTranslations("onboarding.foods");
  const foods = useMemo(
    () => allowedFoods(CATALOG, draft).filter((f) => f.role !== "pantry"),
    [draft],
  );
  const liked = likedForDraft(draft, FOOD_INDEX);
  const proteins = proteinCount(liked, FOOD_INDEX);

  return (
    <div>
      <p className="mb-4 text-sm text-muted">{t("lead")}</p>
      <FoodPicker
        foods={foods}
        selected={liked}
        onChange={(likedFoods) => update({ likedFoods })}
        everything
        status={
          <p className="flex flex-wrap justify-between gap-2">
            <span className="font-semibold">{t("selected", { count: liked.length })}</span>
            {proteins < MIN_LIKED_PROTEINS ? (
              <span className="text-muted">
                {t("needProteins", { min: MIN_LIKED_PROTEINS, count: proteins })}
              </span>
            ) : null}
          </p>
        }
      />
    </div>
  );
}
