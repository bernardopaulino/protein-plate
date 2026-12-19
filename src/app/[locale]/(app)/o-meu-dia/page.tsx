import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DayView } from "@/features/day/day-view";
import { isDemoUser } from "@/domain/demo";
import { DemoBanner } from "@/features/account/demo-banner";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { loadDayState, loadMealRecipes } from "@/server/services/day";
import { loadWeekLogs } from "@/server/services/day-log";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "today" });
  return { title: t("title"), robots: { index: false } };
}

/**
 * The account's day, read from D1 on every visit (the guard already read the profile); changes are
 * saved right after (saveDayAction). Only what the screen needs reaches the browser (never the
 * weight).
 */
export default async function TodayPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { session, profile } = await requireProfile(locale, "/o-meu-dia");
  const db = getDb();
  const [{ items, revision }, mealRecipes, dayLogs] = await Promise.all([
    loadDayState(db, session.user.id),
    loadMealRecipes(db, session.user.id),
    loadWeekLogs(db, session.user.id),
  ]);
  return (
    <>
      {isDemoUser(session.user.id) ? <DemoBanner /> : null}
      <DayView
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
        mealRecipes={mealRecipes}
        dayLogs={dayLogs}
        showKcal={profile.showKcal}
        preferences={{
          diet: profile.diet,
          allergies: profile.allergies,
          likedFoods: profile.likedFoods,
        }}
      />
    </>
  );
}
