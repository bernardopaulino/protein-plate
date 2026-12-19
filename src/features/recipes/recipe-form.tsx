"use client";

import { ChefHat, Loader2 } from "lucide-react";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { FilterChips } from "@/components/protein/chips";
import { Button } from "@/components/ui/button";
import { CATALOG } from "@/content/catalog";
import { recipeResponseSchema } from "@/domain/contracts/recipe-response";
import type { Allergen } from "@/domain/food";
import { isLightMeal, mealTargets, type Meal } from "@/domain/meals";
import { allowedFoods, type Diet, type Equipment } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { servesLightMeal } from "@/domain/recipe-base";
import type { MaxMinutes, RecipeErrorCode } from "@/domain/recipe-options";
import { useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { EquipmentPicker, sameEquipment } from "./equipment-picker";
import { ProteinTargetField, useProteinTarget } from "./protein-target";
import {
  MoreOptions,
  RecipeFoodsField,
  RecipeSummary,
  TimeAndServingsFields,
} from "./recipe-form-fields";
import {
  clampServings,
  initialMealFor,
  initialMinutesFor,
  initialSelection,
  recipeRequestBody,
} from "./recipe-form-state";

export interface RecipeProfile {
  dailyTargetG: number;
  meals: Meal[];
  preWorkoutMeal: Meal | null;
  postWorkoutMeal: Meal | null;
  diet: Diet;
  allergies: Allergen[];
  likedFoods: string[];
  cookMinutes: MaxMinutes;
  equipment: Equipment[];
}

/**
 * New recipe: by default picking the meal is enough; the app picks the base from the foods the
 * person likes and aims for the meal's goal. Optional: a custom protein per serving, the appliances
 * (or no cooking) and the foods the person has; time and servings sit under "Mais opções",
 * prefilled with what the person said in the onboarding form.
 */
export function RecipeForm({
  profile,
  initialMeal,
  initialFoods,
  initialMinutes,
  initialServings,
  initialTarget,
  initialEquipment,
  variant,
}: {
  profile: RecipeProfile;
  initialMeal: string | null;
  initialFoods: string[];
  initialMinutes: number | null;
  initialServings: number;
  /** Custom protein per serving (from "Gerar outra"); null = the meal's goal. */
  initialTarget: number | null;
  /** This recipe's equipment (from "Gerar outra"); null = the profile's. */
  initialEquipment: Equipment[] | null;
  variant: number;
}) {
  const t = useTranslations("recipes.form");
  const te = useTranslations("recipes.errors");
  const tm = useTranslations("meals");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const router = useRouter();
  const formId = useId();

  const foods = useMemo(
    () => allowedFoods(CATALOG, profile).filter((f) => f.role !== "pantry"),
    [profile],
  );
  const allowedIds = useMemo(() => new Set(foods.map((f) => f.id)), [foods]);
  const meals = profile.meals;
  const [meal, setMeal] = useState<Meal>(() => initialMealFor(initialMeal, meals));
  const [selected, setSelected] = useState<string[]>(() =>
    initialSelection(initialFoods, allowedIds),
  );
  const [picking, setPicking] = useState(selected.length > 0);
  const [minutes, setMinutes] = useState(() =>
    initialMinutesFor(initialMinutes, profile.cookMinutes),
  );
  const [servings, setServings] = useState(() => clampServings(initialServings));
  const [status, setStatus] = useState<"idle" | "loading">("idle");
  const [error, setError] = useState<RecipeErrorCode | null>(null);

  // For a light meal, the picker only shows light-meal foods (no chicken at breakfast); what was
  // already chosen (from "O meu dia") stays, because the person put it there
  const light = isLightMeal(meal);
  const pickable = useMemo(() => (light ? foods.filter(servesLightMeal) : foods), [foods, light]);

  const post = profile.postWorkoutMeal;
  const pre = profile.preWorkoutMeal;
  const mealTarget = mealTargets(profile.dailyTargetG, meals, post).get(meal) ?? 0;
  const protein = useProteinTarget(mealTarget, initialTarget);
  const proteinPerServing = protein.custom ? protein.target : mealTarget;

  const [equipment, setEquipment] = useState<Equipment[]>(initialEquipment ?? profile.equipment);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setError(null);
    try {
      const response = await fetch("/api/v1/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          recipeRequestBody({
            meal,
            picking,
            selected,
            minutes,
            servings,
            locale,
            variant,
            customTarget: protein.custom,
            target: protein.target,
            equipment,
            equipmentChanged: !sameEquipment(equipment, profile.equipment),
          }),
        ),
      });
      // An unexpected body (a proxy error page, an older deploy) ends up in the catch below
      const body = recipeResponseSchema.parse(await response.json());
      if (body.ok) {
        router.push(`/receitas/${body.id}`);
        return;
      }
      if (body.code === "unauthorized") {
        router.push("/entrar?next=/receitas/nova");
        return;
      }
      setError(body.code);
    } catch {
      setError("generation_failed");
    }
    setStatus("idle");
  };

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <form
          onSubmit={submit}
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8"
          aria-busy={status === "loading"}
        >
          <div className="flex min-w-0 flex-col gap-5">
            <fieldset className="min-w-0 border-t-2 border-text pt-4 [&>legend]:float-left [&>legend]:mb-3 [&>legend]:w-full [&>legend]:px-0 [&>legend~*]:clear-both">
              <legend className="px-1 font-display text-lg font-bold">{t("meal")}</legend>
              <FilterChips
                className="mt-2"
                label={t("meal")}
                options={meals.map((m) => ({
                  value: m,
                  label:
                    m === post
                      ? `${tm(m)} · ${tm("postWorkout")}`
                      : m === pre
                        ? `${tm(m)} · ${tm("preWorkout")}`
                        : tm(m),
                }))}
                selected={[meal]}
                onChange={(next) => next[0] && setMeal(next[0])}
                wrap
              />
              <p className="mt-2 text-sm text-muted">
                {t("mealTarget", { grams: formatProtein(mealTarget, lang) })}
              </p>
            </fieldset>

            <MoreOptions
              id={`${formId}-more`}
              minutes={minutes}
              servings={servings}
              defaultOpen={picking || protein.custom || initialEquipment !== null}
            >
              <ProteinTargetField value={protein} mealTarget={mealTarget} />

              <fieldset className="min-w-0 border-t-2 border-text pt-4 [&>legend]:float-left [&>legend]:mb-3 [&>legend]:w-full [&>legend]:px-0 [&>legend~*]:clear-both">
                <legend className="px-1 font-display text-lg font-bold">{t("equipment")}</legend>
                <p className="mt-1 text-sm text-muted">{t("equipmentHint")}</p>
                <EquipmentPicker
                  className="mt-3"
                  value={equipment}
                  onChange={setEquipment}
                  profileEquipment={profile.equipment}
                />
              </fieldset>

              <RecipeFoodsField
                headingId={`${formId}-foods`}
                picking={picking}
                onPickingChange={setPicking}
                selected={selected}
                onSelectedChange={setSelected}
                pickable={pickable}
                light={light}
              />

              <TimeAndServingsFields
                minutes={minutes}
                onMinutesChange={setMinutes}
                servings={servings}
                onServingsChange={setServings}
              />
            </MoreOptions>
          </div>

          {/* Desktop: summary and button sticky alongside; on mobile, at the end of the form */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-24">
            <RecipeSummary
              meal={meal}
              customTarget={protein.custom}
              proteinPerServing={proteinPerServing}
              equipment={equipment}
              chosenCount={picking ? selected.length : 0}
              minutes={minutes}
              servings={servings}
            />

            <div aria-live="assertive">
              {error ? (
                <p className="rounded-card border border-border bg-surface p-4">{te(error)}</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" size="lg" className="lg:w-full" disabled={status === "loading"}>
                {status === "loading" ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <ChefHat aria-hidden />
                )}
                {status === "loading" ? t("generating") : t("submit")}
              </Button>
              {status === "loading" ? (
                <p className="text-sm text-muted">{t("generatingHint")}</p>
              ) : null}
            </div>
          </div>
        </form>
      </MotionConfig>
    </LazyMotion>
  );
}
