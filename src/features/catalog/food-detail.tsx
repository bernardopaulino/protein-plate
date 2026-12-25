import { getTranslations } from "next-intl/server";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { KcalDetails } from "@/components/protein/kcal-details";
import { ProteinNumber } from "@/components/protein/protein-number";
import { JsonLd } from "@/components/seo/json-ld";
import { LISTED_FOODS, defaultPortionProtein, foodName } from "@/content/catalog";
import { formatKcal, portionKcal, proteinPer100Kcal } from "@/domain/calories";
import { TCA_REFERENCE, TODO } from "@/domain/contracts/food";
import { defaultPortion, type Food } from "@/domain/food";
import { foodSubgroup } from "@/domain/food-groups";
import { formatProtein } from "@/domain/protein";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";
import { FoodPortion } from "./food-portion";

/** Up to 6 foods from the same subgroup, highest protein per portion first (internal links). */
function relatedFoods(food: Food) {
  const group = foodSubgroup(food);
  return LISTED_FOODS.filter((f) => f.id !== food.id && foodSubgroup(f) === group)
    .sort((a, b) => defaultPortionProtein(b) - defaultPortionProtein(a))
    .slice(0, 6);
}

const HEADING = "text-sm font-semibold text-muted";
const LINES = "mt-1 divide-y divide-border border-b border-border";

/**
 * A food's page: the protein in its usual portion and adding it to the day, on the green block;
 * then only what that number doesn't say (per 100 g, calories, ideas, similar foods).
 */
export async function FoodDetail({ food, locale }: { food: Food; locale: Locale }) {
  const t = await getTranslations("food");
  const tc = await getTranslations("categories");
  const te = await getTranslations("ease");
  const tw = await getTranslations("weightBasis");
  const common = await getTranslations("common");
  const ts = await getTranslations("seo");
  const tn = await getTranslations("nav");
  const lang = HTML_LANG[locale];
  const ideas = food.ideas[locale];
  const related = relatedFoods(food);
  const density = proteinPer100Kcal(food);
  const per100 = `${t("per100")} · ${tw(food.weightBasis)}`;
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { name: ts("breadcrumbHome"), path: "/" },
      { name: tn("foods"), path: "/alimentos" },
      { name: foodName(food, locale), path: `/alimentos/${food.id}` },
    ].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, locale),
    })),
  };

  return (
    <article className="grid grid-cols-1 gap-x-12 gap-y-8 pb-8 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:items-start xl:gap-x-20">
      <JsonLd data={breadcrumb} />
      <ScreenHero className="lg:sticky lg:top-24">
        <HeroBar back={{ href: "/alimentos", label: t("back") }} />
        <h1 className="text-[1.75rem] leading-[1.1] font-semibold tracking-[-0.03em] lg:text-[2rem]">
          {foodName(food, locale)}
        </h1>
        <p className="mt-2 text-hero-muted">
          {tc(food.category)} · {te(String(food.ease) as "1" | "2" | "3")}
        </p>
        {food.processing === "ultra" ? (
          <p className="mt-1 font-semibold">{common("whey")}</p>
        ) : null}
        <FoodPortion food={food} />
      </ScreenHero>

      <div className="flex min-w-0 flex-col gap-10">
        <div>
          <p className="flex min-h-13 items-center justify-between gap-4 border-b border-border py-2 text-lg">
            {per100}
            <ProteinNumber value={food.proteinPer100g} />
          </p>
          <KcalDetails title={common("kcalTitle")} note={common("kcalNote")}>
            <ul className="divide-y divide-border">
              {[
                ...food.portions.map((p) => ({
                  label: p.label[locale],
                  kcal: portionKcal(food, p.id),
                })),
                { label: per100, kcal: food.kcalPer100g },
              ].map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-3 py-2">
                  <span>{row.label}</span>
                  <span className="text-muted tabular">
                    {common("kcal", { kcal: formatKcal(row.kcal, lang) })}
                  </span>
                </li>
              ))}
            </ul>
            {density !== null ? (
              <p className="mt-2 font-semibold">
                {common("proteinPer100Kcal", { grams: formatProtein(density, lang) })}
              </p>
            ) : null}
          </KcalDetails>
        </div>

        {ideas.length > 0 ? (
          <section aria-labelledby="ideias">
            <h2 id="ideias" className={HEADING}>
              {t("ideas")}
            </h2>
            <ul className={LINES}>
              {ideas.map((idea) => (
                <li key={idea} className="flex min-h-13 items-center py-2 text-lg">
                  {idea}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {related.length > 0 ? (
          <section aria-labelledby="parecidos">
            <h2 id="parecidos" className={HEADING}>
              {t("related")}
            </h2>
            {/*
              grid-cols-1 (minmax(0, 1fr)): without it, the implicit column grows to fit the whole
              name and truncate doesn't clip
            */}
            <ul className="mt-1 grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {related.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/alimentos/${other.id}`}
                    className="flex min-h-16 items-center gap-3 border-b border-border py-3 transition-colors duration-200 hover:border-primary"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold">{foodName(other, locale)}</span>
                      <span className="truncate text-sm text-muted">
                        {defaultPortion(other).label[locale]}
                      </span>
                    </span>
                    <ProteinNumber value={defaultPortionProtein(other)} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-sm text-muted">
          {food.tcaCode === TCA_REFERENCE
            ? common("sourceReference")
            : food.tcaCode === TODO
              ? `${common("source")}. ${common("provisional")}`
              : `${common("source")} (${food.tcaCode})`}
        </p>
      </div>
    </article>
  );
}
