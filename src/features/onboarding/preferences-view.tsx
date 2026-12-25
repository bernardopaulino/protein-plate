"use client";

import { Check, ChevronRight, Loader2 } from "lucide-react";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type ComponentType } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { CATALOG, FOOD_INDEX, foodNameById } from "@/content/catalog";
import type { ClientProfile } from "@/domain/contracts/profile";
import { selectionOf } from "@/domain/food-groups";
import { allowedFoods } from "@/domain/preferences";
import { formatProtein } from "@/domain/protein";
import { useRouter } from "@/i18n/navigation";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { savePreferencesAction } from "@/server/actions/account";
import { PREFERENCES, isComplete, type Draft, type Preference } from "./draft";
import type { FieldsProps } from "./fields/field-parts";
import { FoodsFields } from "./fields/foods-fields";
import { GoalFields } from "./fields/goal-fields";
import { KitchenFields } from "./fields/kitchen-fields";
import { MealsFields } from "./fields/meals-fields";
import { RestrictionsFields } from "./fields/restrictions-fields";
import { draftToEdit, inputFor, likedAfterRestrictions } from "./preferences";

const FIELDS: Record<Preference, ComponentType<FieldsProps>> = {
  goal: GoalFields,
  meals: MealsFields,
  restrictions: RestrictionsFields,
  foods: FoodsFields,
  kitchen: KitchenFields,
};

/** What is stored in each line, in a few words. */
function usePreferenceValues(profile: ClientProfile): Record<Preference, string> {
  const t = useTranslations("preferences");
  const tm = useTranslations("meals");
  const to = useTranslations("onboarding");
  const lang = HTML_LANG[useLocale()];

  const allowed = allowedFoods(CATALOG, profile).filter((f) => f.role !== "pantry");
  const everything =
    selectionOf(
      allowed.map((f) => f.id),
      new Set(profile.likedFoods),
    ) === "all";

  return {
    goal: t("goalValue", { grams: formatProtein(profile.dailyTargetG, lang) }),
    meals: profile.meals
      .map((meal) =>
        meal === profile.preWorkoutMeal
          ? t("preWorkout", { meal: tm(meal) })
          : meal === profile.postWorkoutMeal
            ? t("postWorkout", { meal: tm(meal) })
            : tm(meal),
      )
      .join(", "),
    restrictions: [
      to(`restrictions.diets.${profile.diet}.label`),
      profile.allergies.length === 0
        ? t("noAllergies")
        : t("allergies", {
            list: profile.allergies
              .map((a) => to(`restrictions.allergyNames.${a}`).toLowerCase())
              .join(", "),
          }),
    ].join(" · "),
    foods: everything
      ? to("foods.everything")
      : t("foodsValue", { count: profile.likedFoods.length }),
    kitchen: t("kitchenValue", {
      minutes: profile.cookMinutes,
      equipment: profile.equipment
        .map((e) => to(`kitchen.equipmentNames.${e}`).toLowerCase())
        .join(", "),
    }),
  };
}

/** One preference in the sheet: mounted each time it opens, so it starts from what is stored. */
function PreferenceEditor({
  part,
  profile,
  onSaved,
}: {
  part: Preference;
  profile: ClientProfile;
  onSaved: () => void;
}) {
  const t = useTranslations("preferences");
  const to = useTranslations("onboarding");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => draftToEdit(part, profile));
  const [status, setStatus] = useState<"idle" | "saving" | "error" | "liked">("idle");
  const [refreshing, startRefresh] = useTransition();
  const Fields = FIELDS[part];
  const saving = status === "saving" || refreshing;
  const added =
    part === "restrictions" ? likedAfterRestrictions(draft, profile, FOOD_INDEX).added : [];

  const save = async () => {
    setStatus("saving");
    const result = await savePreferencesAction(inputFor(part, draft, profile, FOOD_INDEX)).catch(
      () => null,
    );
    if (result?.ok) {
      // In the same transition: the sheet closes on a list that already shows the new value
      startRefresh(() => {
        router.refresh();
        onSaved();
      });
      return;
    }
    if (result?.code === "unauthorized") {
      router.replace("/entrar?next=/conta/preferencias");
      return;
    }
    setStatus(result?.code === "liked_foods" ? "liked" : "error");
  };

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-6">
          <Fields
            draft={draft}
            update={(patch) => {
              setDraft((d) => ({ ...d, ...patch }));
              setStatus("idle");
            }}
          />
        </div>
      </MotionConfig>
      <div className="border-t border-border px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div aria-live="polite" className="text-sm not-empty:pb-3">
          {status === "error" ? (
            <p>{tc("technicalError")}</p>
          ) : status === "liked" ? (
            <p>{to("likedError")}</p>
          ) : added.length > 0 ? (
            <p>
              {t("topUp", {
                foods: added.map((id) => foodNameById(id, locale).toLowerCase()).join(", "),
              })}
            </p>
          ) : null}
        </div>
        <Button
          className="w-full"
          disabled={saving || !isComplete(part, draft, FOOD_INDEX)}
          onClick={() => void save()}
        >
          {saving ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {saving ? tc("saving") : t("save")}
        </Button>
      </div>
    </LazyMotion>
  );
}

/**
 * "As minhas preferências": one line per thing the app knows, with what is stored. Tapping one
 * opens only that part, and saving changes nothing else.
 */
export function PreferencesView({ profile }: { profile: ClientProfile }) {
  const t = useTranslations("preferences");
  const ta = useTranslations("account");
  const tc = useTranslations("common");
  const values = usePreferenceValues(profile);
  const [part, setPart] = useState<Preference>("goal");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Preference | null>(null);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 md:pb-12">
      <ScreenHero>
        <HeroBar back={{ href: "/conta", label: ta("title") }} />
        <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.03em] lg:text-[2rem]">
          {t("title")}
        </h1>
      </ScreenHero>

      <ul className="divide-y divide-border border-b border-border">
        {PREFERENCES.map((key) => (
          <li key={key}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setPart(key);
                setSaved(null);
                setOpen(true);
              }}
              className="group flex min-h-16 w-full items-center gap-4 py-3.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t(key)}</span>
                <span className="mt-0.5 block text-muted">{values[key]}</span>
              </span>
              {saved === key ? (
                <span className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <Check aria-hidden className="size-4" />
                  {tc("saved")}
                </span>
              ) : (
                <ChevronRight
                  aria-hidden
                  className="size-5 shrink-0 text-muted transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">
        {saved ? `${t(saved)}: ${tc("saved")}` : null}
      </p>

      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={t(part)}
        showTitle
        closeLabel={tc("close")}
        // The food list changes height with the search and the groups: the sheet stays put
        className={cn("bg-bg", part === "foods" && "h-[88dvh]")}
      >
        <PreferenceEditor
          part={part}
          profile={profile}
          onSaved={() => {
            setSaved(part);
            setOpen(false);
          }}
        />
      </BottomSheet>
    </div>
  );
}
