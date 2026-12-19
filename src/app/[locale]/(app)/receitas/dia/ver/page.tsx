import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MEALS, isMeal, type Meal } from "@/domain/meals";
import { DayRecipesView } from "@/features/recipes/day-recipes-view";
import type { Locale } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { loadDayJob } from "@/server/recipes/day-jobs";
import { getRecipes } from "@/server/recipes/queries";

export const dynamic = "force-dynamic";

const RECIPE_ID = /^[0-9a-zA-Z]{6,20}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "recipes.dayView" });
  return { title: t("title"), robots: { index: false } };
}

/** `r=almoco.AbC123xyz0,jantar.…` → meal and recipe, with no duplicates or unexpected values. */
function parsePairs(value: unknown): { meal: Meal; id: string }[] {
  if (typeof value !== "string") return [];
  const seen = new Set<Meal>();
  const pairs: { meal: Meal; id: string }[] = [];
  for (const part of value.split(",").slice(0, MEALS.length)) {
    const [meal, id] = part.split(".");
    if (!meal || !id || !isMeal(meal) || !RECIPE_ID.test(id) || seen.has(meal)) continue;
    seen.add(meal);
    pairs.push({ meal, id });
  }
  return pairs;
}

/**
 * The day as recipes (after "Gerar o meu dia"): follows the job in the URL (`job=`), showing each
 * meal as it is ready. Older links carry the recipes themselves (`r=refeição.id`, `f=` failed).
 */
export default async function DayRecipesViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const { session, profile } = await requireProfile(locale, "/receitas/dia");
  const db = getDb();
  const job =
    typeof query.job === "string" ? await loadDayJob(db, session.user.id, query.job) : null;
  // A job (after "Gerar o meu dia") or, for links from before jobs, the pairs in the URL
  const pairs = job
    ? job.meals.flatMap((m) => (m.status === "ok" ? [{ meal: m.meal, id: m.id }] : []))
    : parsePairs(query.r).filter((p) => profile.meals.includes(p.meal));
  const loaded = await getRecipes(
    db,
    pairs.map((p) => p.id),
  );
  const byId = new Map(loaded.map((r) => [r.id, r]));
  const day = pairs
    .map((p) => ({ meal: p.meal, recipe: byId.get(p.id) }))
    .filter((d): d is { meal: Meal; recipe: NonNullable<typeof d.recipe> } => Boolean(d.recipe))
    .sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
  const failed = job
    ? job.meals.flatMap((m) => (m.status === "failed" ? [m.meal] : []))
    : typeof query.f === "string"
      ? query.f
          .split(",")
          .filter(isMeal)
          .filter((m) => profile.meals.includes(m) && !day.some((d) => d.meal === m))
      : [];
  const waiting = job ? job.meals.flatMap((m) => (m.status === "pending" ? [m.meal] : [])) : [];
  return (
    <DayRecipesView
      locale={locale}
      day={day}
      failed={failed}
      pending={
        job && typeof query.job === "string" ? { jobId: query.job, meals: waiting } : undefined
      }
      dailyTargetG={profile.dailyTargetG}
      showKcal={profile.showKcal}
    />
  );
}
