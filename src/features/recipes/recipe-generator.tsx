"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useId, useMemo, useState } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { Button } from "@/components/ui/button";
import { CATALOG, foodNameById } from "@/content/catalog";
import { recipeDayResponseSchema, recipeResponseSchema } from "@/domain/contracts/recipe-response";
import type { Allergen } from "@/domain/food";
import { isLightMeal, mealTargets, type Meal } from "@/domain/meals";
import { allowedFoods, type Diet, type Equipment } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { servesLightMeal } from "@/domain/recipe-base";
import { recipeTarget, type MaxMinutes, type RecipeErrorCode } from "@/domain/recipe-options";
import { useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { sameEquipment } from "./equipment-picker";
import { useProteinTarget } from "./protein-target";
import {
  WHOLE_DAY,
  clampServings,
  initialChoiceFor,
  initialMinutesFor,
  initialSelection,
  recipeDayRequestBody,
  recipeRequestBody,
  type RecipeChoice,
} from "./recipe-request";
import type { RecipeStart } from "./recipe-start";

/** Most recipes never need it: its code (and the food picker's) loads when asked for. */
const RecipeAdjust = dynamic(() => import("./recipe-adjust").then((m) => m.RecipeAdjust));

export interface RecipeProfile {
  dailyTargetG: number;
  meals: Meal[];
  postWorkoutMeal: Meal | null;
  diet: Diet;
  allergies: Allergen[];
  cookMinutes: MaxMinutes;
  equipment: Equipment[];
}

const post = async (path: string, body: unknown): Promise<unknown> => {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
};

/**
 * "Receitas", the action: choose a meal (or the whole day) and tap "Gerar". The app picks the foods
 * and aims for the meal's goal; one line says what will be used and "Ajustar" changes it.
 */
export function RecipeGenerator({
  profile,
  start,
  remaining,
}: {
  profile: RecipeProfile;
  start: RecipeStart;
  /** New recipes that can still be generated today (the whole day needs one per meal). */
  remaining: number;
}) {
  const t = useTranslations("recipes.form");
  const tr = useTranslations("recipes");
  const te = useTranslations("recipes.errors");
  const tm = useTranslations("meals");
  const locale = useLocale();
  const lang = HTML_LANG[locale];
  const router = useRouter();
  const questionId = useId();

  const { meals } = profile;
  const foods = useMemo(
    () => allowedFoods(CATALOG, profile).filter((f) => f.role !== "pantry"),
    [profile],
  );
  const [choice, setChoice] = useState<RecipeChoice>(() => initialChoiceFor(start.choice, meals));
  const [selected, setSelected] = useState<string[]>(() =>
    initialSelection(start.foods, new Set(foods.map((f) => f.id))),
  );
  const [minutes, setMinutes] = useState(() =>
    initialMinutesFor(start.minutes, profile.cookMinutes),
  );
  const [servings, setServings] = useState(() => clampServings(start.servings));
  const [equipment, setEquipment] = useState<Equipment[]>(start.equipment ?? profile.equipment);
  const [adjusting, setAdjusting] = useState(false);
  // Stays mounted after the first time, so closing can animate
  const [adjustUsed, setAdjustUsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<RecipeErrorCode | null>(null);
  const [left, setLeft] = useState(remaining);

  const wholeDay = choice === WHOLE_DAY;
  const mealTarget = wholeDay
    ? profile.dailyTargetG
    : recipeTarget(
        mealTargets(profile.dailyTargetG, meals, profile.postWorkoutMeal).get(choice) ?? 0,
      );
  const protein = useProteinTarget(mealTarget, start.target);
  const target = !wholeDay && protein.custom ? protein.target : mealTarget;
  // For a light meal, the picker only shows light-meal foods (no chicken at breakfast); what was
  // already chosen (from "Hoje") stays, because the person put it there
  const light = !wholeDay && isLightMeal(choice);
  const pickable = useMemo(() => (light ? foods.filter(servesLightMeal) : foods), [foods, light]);
  const enough = !wholeDay || left >= meals.length;

  const generate = async () => {
    const shared = {
      minutes,
      servings,
      locale,
      equipment,
      equipmentChanged: !sameEquipment(equipment, profile.equipment),
    };
    // An unexpected body (a proxy error page, an older deploy) ends up in the caller's catch
    if (choice === WHOLE_DAY) {
      const body = recipeDayResponseSchema.parse(
        await post("/api/v1/recipes/day", recipeDayRequestBody(shared)),
      );
      // The recipes arrive on that page as each meal is ready
      if (body.ok) return { pathname: "/receitas/dia/ver", query: { job: body.jobId } };
      if (body.remaining !== undefined) setLeft(body.remaining);
      return body.code;
    }
    const body = recipeResponseSchema.parse(
      await post(
        "/api/v1/recipes",
        recipeRequestBody({
          ...shared,
          meal: choice,
          selected,
          variant: start.variant,
          customTarget: protein.custom,
          target: protein.target,
        }),
      ),
    );
    return body.ok ? { pathname: `/receitas/${body.id}` } : body.code;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || !enough) return;
    setLoading(true);
    setError(null);
    const result = await generate().catch((): RecipeErrorCode => "generation_failed");
    if (typeof result !== "string") return router.push(result);
    if (result === "unauthorized") return router.push("/entrar?next=/receitas");
    setError(result);
    setLoading(false);
  };

  return (
    <ScreenHero>
      <form onSubmit={submit} aria-busy={loading}>
        <HeroBar title={tr("title")} />
        <p id={questionId} className="text-2xl font-semibold tracking-[-0.03em]">
          {t("question")}
        </p>
        <RadioGroup
          aria-labelledby={questionId}
          value={choice}
          onValueChange={(next) => setChoice(next)}
          className="mt-4 flex flex-wrap gap-2"
        >
          {[...meals, WHOLE_DAY].map((option) => (
            <Radio.Root
              key={option}
              value={option}
              className={cn(
                "inline-flex min-h-11 cursor-default items-center rounded-control px-4 font-semibold transition-colors duration-200 select-none",
                option === choice ? "bg-accent text-[#1f1b16]" : "bg-hero-track text-on-hero",
              )}
            >
              {option === WHOLE_DAY ? t("wholeDay") : tm(option)}
            </Radio.Root>
          ))}
        </RadioGroup>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="min-w-0 text-hero-muted tabular">
            {t("summary", { grams: formatProtein(target, lang), minutes, servings })}
            {!wholeDay && selected.length > 0 ? (
              <span className="block truncate">
                {t("with", { foods: selected.map((id) => foodNameById(id, locale)).join(", ") })}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => {
              setAdjustUsed(true);
              setAdjusting(true);
            }}
            aria-haspopup="dialog"
            className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-2 font-semibold underline-offset-4 hover:underline"
          >
            <SlidersHorizontal aria-hidden className="size-5" />
            {t("adjust")}
          </button>
        </div>

        <Button
          type="submit"
          size="lg"
          variant="hero"
          className="mt-5 w-full"
          disabled={loading || !enough}
        >
          {loading ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {loading
            ? wholeDay
              ? t("generatingDay", { count: meals.length })
              : t("generating")
            : wholeDay
              ? t("submitDay")
              : t("submit")}
        </Button>
        <p aria-live="polite" className="mt-3 empty:hidden">
          {loading
            ? t("generatingHint")
            : !enough
              ? t("quotaShort", { count: meals.length, remaining: left })
              : error
                ? te(error)
                : null}
        </p>
      </form>

      {adjustUsed ? (
        <RecipeAdjust
          open={adjusting}
          onOpenChange={setAdjusting}
          minutes={minutes}
          onMinutesChange={setMinutes}
          servings={servings}
          onServingsChange={setServings}
          equipment={equipment}
          onEquipmentChange={setEquipment}
          profileEquipment={profile.equipment}
          single={
            wholeDay
              ? null
              : {
                  protein,
                  mealTarget,
                  selected,
                  onSelectedChange: setSelected,
                  pickable,
                  light,
                }
          }
        />
      ) : null}
    </ScreenHero>
  );
}
