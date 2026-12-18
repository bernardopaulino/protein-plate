import { ArrowLeft, Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Illustration } from "@/components/illustration";
import { KcalDetails } from "@/components/protein/kcal-details";
import { ProteinNumber } from "@/components/protein/protein-number";
import { JsonLd } from "@/components/seo/json-ld";
import { foodImage } from "@/content/food-images.generated";
import { portionUnits } from "@/content/food-models.generated";
import { formatKcal, portionKcal, proteinPer100Kcal } from "@/domain/calories";
import { TCA_REFERENCE, TODO } from "@/domain/contracts/food";
import { defaultPortion } from "@/domain/food";
import { foodSubgroup, subgroupSection } from "@/domain/food-groups";
import { SectionGlyph } from "@/components/wheel/sector-glyph";
import { formatProtein, portionProtein } from "@/domain/protein";
import { AddToDay } from "./add-to-day";
import { LISTED_FOODS, defaultPortionProtein, foodName } from "@/content/catalog";
import { Food3D } from "@/features/plate-3d/food-3d";
import { Link } from "@/i18n/navigation";
import { HTML_LANG, type Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";
import type { Food } from "@/domain/food";

/** Up to 6 foods from the same subgroup, highest protein per portion first (internal links). */
function relatedFoods(food: Food) {
  const group = foodSubgroup(food);
  return LISTED_FOODS.filter((f) => f.id !== food.id && foodSubgroup(f) === group)
    .sort((a, b) => defaultPortionProtein(b) - defaultPortionProtein(a))
    .slice(0, 6);
}

/** A food's page: portions, calories, ideas, add to day and similar foods. */
export async function FoodDetail({ food, locale }: { food: Food; locale: Locale }) {
  const t = await getTranslations("food");
  const tc = await getTranslations("categories");
  const te = await getTranslations("ease");
  const tw = await getTranslations("weightBasis");
  const common = await getTranslations("common");
  const lang = HTML_LANG[locale];
  const ideas = food.ideas[locale];
  const ts = await getTranslations("seo");
  const tn = await getTranslations("nav");
  const related = relatedFoods(food);
  const subgroup = foodSubgroup(food);
  const density = proteinPer100Kcal(food);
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
    <article className="mx-auto max-w-6xl pb-8">
      <JsonLd data={breadcrumb} />
      <Link
        href="/alimentos"
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-muted hover:text-text"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t("back")}
      </Link>

      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2.5rem] leading-[0.95] font-semibold tracking-[-0.03em] sm:text-[4rem]">
            {foodName(food, locale)}
          </h1>
          <p className="mt-3 flex items-center gap-2 font-semibold text-muted">
            {subgroup ? (
              <SectionGlyph section={subgroupSection(subgroup)} className="size-5" />
            ) : null}
            {tc(food.category)} · {te(String(food.ease) as "1" | "2" | "3")}
          </p>
          {food.processing === "ultra" ? (
            <p className="mt-2 inline-block rounded-md bg-accent px-3 py-1 text-sm font-bold text-[#1f1b16]">
              {common("whey")}
            </p>
          ) : null}
        </div>
        <p className="text-right">
          <ProteinNumber value={defaultPortionProtein(food)} size="hero" className="text-primary" />
          <span className="block text-sm text-muted">
            {defaultPortion(food).label[locale]} · {common("perPortion")}
          </span>
        </p>
        {/* "Ver em 3D" below the number; the viewer opens at full width */}
        <Food3D
          foodId={food.id}
          count={portionUnits(food.id, defaultPortion(food).grams)}
          label={`${foodName(food, locale)}, ${defaultPortion(food).label[locale].toLowerCase()}`}
          className="flex w-full flex-col items-end"
        />
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="contents lg:block lg:min-w-0">
          <section aria-labelledby="porcoes" className="order-1">
            <h2 id="porcoes" className="text-lg font-bold">
              {t("portions")}
            </h2>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {food.portions.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="font-semibold">{p.label[locale]}</span>
                    <span className="ml-2 text-sm text-muted tabular">
                      {formatProtein(p.grams, lang)} g
                    </span>
                  </span>
                  <ProteinNumber value={portionProtein(food, p.id)} size="md" />
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 py-3 text-muted">
                <span>
                  {t("per100")} · {tw(food.weightBasis)}
                </span>
                <ProteinNumber value={food.proteinPer100g} size="md" />
              </li>
            </ul>
            <KcalDetails title={common("kcalTitle")} note={common("kcalNote")} className="mt-3">
              <ul className="divide-y divide-border">
                {food.portions.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <span>{p.label[locale]}</span>
                    <span className="text-muted tabular">
                      {common("kcal", { kcal: formatKcal(portionKcal(food, p.id), lang) })}
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {t("per100")} · {tw(food.weightBasis)}
                  </span>
                  <span className="text-muted tabular">
                    {common("kcal", { kcal: formatKcal(food.kcalPer100g, lang) })}
                  </span>
                </li>
              </ul>
              {density !== null ? (
                <p className="mt-2 font-semibold">
                  {common("proteinPer100Kcal", { grams: formatProtein(density, lang) })}
                </p>
              ) : null}
            </KcalDetails>
          </section>

          {ideas.length > 0 ? (
            <section aria-labelledby="ideias" className="order-3 lg:mt-8">
              <h2 id="ideias" className="text-lg font-bold">
                {t("ideas")}
              </h2>
              <ul className="mt-3 flex flex-col gap-2">
                {ideas.map((idea) => (
                  <li
                    key={idea}
                    className="flex items-start gap-3 rounded-card bg-primary-soft p-3"
                  >
                    <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                    {idea}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <p className="order-4 text-sm text-muted lg:mt-8">
            {food.tcaCode === TCA_REFERENCE
              ? common("sourceReference")
              : food.tcaCode === TODO
                ? `${common("source")}. ${common("provisional")}`
                : `${common("source")} (${food.tcaCode})`}
          </p>
        </div>
        {/* On mobile it follows the portions; on desktop, in a sticky column alongside */}
        <div className="order-2 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1">
          <AddToDay foodId={food.id} food={food} />
        </div>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="parecidos" className="mt-12">
          <h2 id="parecidos" className="text-lg font-bold">
            {t("related")}
          </h2>
          {/*
            grid-cols-1 (minmax(0, 1fr)): without it, the implicit column grows to fit the whole
            name and truncate doesn't clip
          */}
          <ul className="mt-3 grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((other) => (
              <li key={other.id}>
                <Link
                  href={`/alimentos/${other.id}`}
                  className="flex min-h-16 items-center gap-3 border-t border-border py-3 transition-colors duration-200 hover:border-primary"
                >
                  <Illustration src={foodImage(other.id)} size={40} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{foodName(other, locale)}</span>
                    <span className="truncate text-sm text-muted">
                      {defaultPortion(other).label[locale]}
                    </span>
                  </span>
                  <ProteinNumber value={defaultPortionProtein(other)} size="md" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
