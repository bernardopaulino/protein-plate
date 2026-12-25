"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { RecipeRow } from "@/components/protein/recipe-row";
import type { RecipeCard } from "@/domain/contracts/recipe";

/** How many show before "Ver todas". */
const FIRST = 6;

/**
 * "As tuas receitas": the ones generated, used and saved, in one list with the latest first (the
 * saved ones carry a mark). Nothing before the first recipe.
 */
export function RecipeList({ recipes }: { recipes: readonly RecipeCard[] }) {
  const t = useTranslations("mealsScreen");
  const td = useTranslations("recipes.detail");
  const tm = useTranslations("meals");
  const [all, setAll] = useState(false);
  const titleId = useId();
  if (recipes.length === 0) return null;
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="border-b border-border pb-2 text-sm font-semibold text-muted">
        {t("recipes")}
      </h2>
      <ul className="divide-y divide-border border-b border-border">
        {(all ? recipes : recipes.slice(0, FIRST)).map((r) => (
          <li key={r.id}>
            <RecipeRow
              href={`/receitas/${r.id}`}
              title={r.title}
              detail={`${tm(r.meal)} · ${td("time", { minutes: r.prepMinutes })}`}
              protein={r.proteinPerServingG}
              image={r.image}
              savedLabel={r.saved ? t("saved") : undefined}
            />
          </li>
        ))}
      </ul>
      {recipes.length > FIRST ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="min-h-11 font-semibold text-primary underline-offset-4 hover:underline"
        >
          {all ? t("showLess") : t("showAll", { count: recipes.length })}
        </button>
      ) : null}
    </section>
  );
}
