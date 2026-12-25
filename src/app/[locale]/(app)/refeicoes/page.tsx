import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isDemoUser } from "@/domain/demo";
import { DemoBanner } from "@/features/account/demo-banner";
import { MealsView } from "@/features/meals/meals-view";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { loadPendingDayJob } from "@/server/recipes/day-jobs";
import { loadDayState } from "@/server/services/day";
import { loadRecipeBook } from "@/server/services/meal-recipes";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "mealsScreen" });
  return { title: t("title"), robots: { index: false } };
}

/**
 * The account's meals, read from D1 on every visit (the guard already read the profile); changes
 * are saved right after (saveDayAction). Only what the screen needs reaches the browser (never the
 * weight).
 */
export default async function MealsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { session, profile } = await requireProfile(locale, "/refeicoes");
  const db = getDb();
  const [{ items, revision }, recipes, job] = await Promise.all([
    loadDayState(db, session.user.id),
    loadRecipeBook(db, session.user.id, profile),
    loadPendingDayJob(db, session.user.id),
  ]);
  return (
    <MealsView
      notice={isDemoUser(session.user.id) ? <DemoBanner /> : undefined}
      day={{
        profile: {
          dailyTargetG: profile.dailyTargetG,
          meals: profile.meals,
          preWorkoutMeal: profile.preWorkoutMeal,
          postWorkoutMeal: profile.postWorkoutMeal,
        },
        items,
        revision,
      }}
      preferences={{
        diet: profile.diet,
        allergies: profile.allergies,
        likedFoods: profile.likedFoods,
      }}
      cooking={{ cookMinutes: profile.cookMinutes, equipment: profile.equipment }}
      recipes={recipes}
      job={job}
      showKcal={profile.showKcal}
    />
  );
}
