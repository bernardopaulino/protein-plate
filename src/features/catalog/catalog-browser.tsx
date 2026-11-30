"use client";

import { Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { MEALS, type Meal } from "@/domain/meals";
import type { Locale } from "@/i18n/routing";
import {
  STATE_KEY,
  catalogResults,
  filterItems,
  groupResults,
  searchIndex,
  sectionCounts,
  sectionIndex,
  sorterFor,
  validSavedState,
  type EaseFilter,
  type SectionFilter,
  type Sort,
} from "./catalog-filters";
import { FoodGrid, GroupHeading, SectionTiles, SelectPill } from "./catalog-parts";
import type { CatalogItem, CatalogSection } from "./catalog-types";
import { useSoftNavigation } from "./use-soft-navigation";

/**
 * Catálogo (ecrã 6): pesquisa; as 5 secções do formulário em cartões (sem nada a sair do ecrã);
 * refeição, preparação e ordem numa barra com nomes; os resultados agrupados por subgrupo (ou por
 * secção em "Todos"), com os de mais proteína primeiro. As regras estão em catalog-filters.ts.
 */
export function CatalogBrowser({
  items,
  sections: sectionList,
  allImage,
  basePath,
}: {
  items: CatalogItem[];
  sections: CatalogSection[];
  allImage: string | undefined;
  basePath: string;
}) {
  const t = useTranslations("catalog");
  const tm = useTranslations("meals");
  const te = useTranslations("ease");
  const locale = useLocale() as Locale;
  const searchId = useId();

  const [query, setQuery] = useState("");
  const [section, setSection] = useState<SectionFilter>("all");
  const [meal, setMeal] = useState<Meal | "">("");
  const [ease, setEase] = useState<EaseFilter | "">("");
  const [sort, setSort] = useState<Sort>("protein");

  useEffect(() => {
    try {
      const saved = validSavedState(
        JSON.parse(sessionStorage.getItem(STATE_KEY) ?? "null"),
        sectionList.map((s) => s.id),
      );
      /* eslint-disable react-hooks/set-state-in-effect -- só existe no browser, depois da hidratação */
      if (saved.section !== undefined) setSection(saved.section);
      if (saved.meal !== undefined) setMeal(saved.meal);
      if (saved.ease !== undefined) setEase(saved.ease);
      if (saved.sort !== undefined) setSort(saved.sort);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // armazenamento bloqueado ou valor estragado: começa do zero
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao montar
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify({ section, meal, ease, sort }));
    } catch {
      // ignorar
    }
  }, [section, meal, ease, sort]);

  const sectionOf = useMemo(() => sectionIndex(sectionList), [sectionList]);
  const filtered = useMemo(() => filterItems(items, meal, ease), [items, meal, ease]);
  const counts = useMemo(() => sectionCounts(filtered, sectionOf), [filtered, sectionOf]);

  const searching = query.trim() !== "";
  // O índice da pesquisa só se monta quando há pesquisa
  const search = useMemo(() => (searching ? searchIndex(items) : null), [items, searching]);
  const sorter = useMemo(() => sorterFor(sort, locale), [sort, locale]);
  const results = useMemo(
    () => catalogResults({ filtered, query, search, section, sectionOf, sorter }),
    [filtered, query, search, section, sectionOf, sorter],
  );
  // Sem grupos na pesquisa
  const groups = useMemo(
    () =>
      searching
        ? null
        : groupResults({ results, section, sections: sectionList, sectionOf, sorter }),
    [results, searching, section, sectionList, sectionOf, sorter],
  );
  const softNav = useSoftNavigation();

  const hasFilters = meal !== "" || ease !== "";
  const clearAll = () => {
    setQuery("");
    setMeal("");
    setEase("");
    setSection("all");
  };

  const sections: SectionFilter[] = ["all", ...sectionList.map((s) => s.id)];
  const sectionInfo = (s: SectionFilter) =>
    s === "all"
      ? { title: t("all"), image: allImage }
      : (sectionList.find((x) => x.id === s) ?? { title: s, image: undefined });

  return (
    <div className="flex flex-col gap-6">
      <div className="relative max-w-2xl">
        <label htmlFor={searchId} className="sr-only">
          {t("search")}
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
        />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          className="h-13 w-full rounded-full border border-border bg-surface pr-12 pl-12 text-base focus:border-primary"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={t("clearSearch")}
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-track hover:text-text"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {/* Secções: cartões que cabem sempre no ecrã (3 por linha no telemóvel, 6 no desktop) */}
      <SectionTiles
        sections={sections}
        value={section}
        onChange={setSection}
        counts={counts}
        info={sectionInfo}
        disabled={searching}
      />

      {/* Barra de filtros: cada controlo diz o que é; nada sai do ecrã */}
      <div className="flex flex-col gap-3 border-y border-border py-3 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <SelectPill
            label={t("meal")}
            value={meal}
            onChange={setMeal}
            active={meal !== ""}
            options={[
              { value: "" as const, label: t("anyMeal") },
              ...MEALS.map((x) => ({ value: x, label: tm(x) })),
            ]}
          />
          <SelectPill
            label={t("ease")}
            value={ease}
            onChange={setEase}
            active={ease !== ""}
            options={[
              { value: "" as const, label: t("anyEase") },
              ...(["1", "2", "3"] as const).map((x) => ({ value: x, label: te(x) })),
            ]}
          />
          <div className="col-span-2 sm:col-span-1">
            <SelectPill
              label={t("sort")}
              value={sort}
              onChange={setSort}
              active={false}
              options={[
                { value: "protein", label: t("sortProtein") },
                { value: "density", label: t("sortDensity") },
                { value: "ease", label: t("sortEase") },
                { value: "name", label: t("sortName") },
              ]}
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 md:justify-end">
          <p aria-live="polite" className="text-sm text-muted">
            {t("count", { count: results.length })}
          </p>
          {hasFilters || searching ? (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              <X aria-hidden />
              {t("clear")}
            </Button>
          ) : null}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-card border border-dashed border-border p-8 text-center">
          <p className="font-semibold">{t("emptyTitle")}</p>
          <p className="mt-1 text-muted">{t("emptyBody")}</p>
          <Button variant="secondary" className="mt-4" onClick={clearAll}>
            {t("clear")}
          </Button>
        </div>
      ) : (
        <div
          key={searching ? "search" : section}
          className="flex animate-in flex-col gap-10 duration-200 ease-out fade-in-0 slide-in-from-bottom-2"
          {...softNav}
        >
          {groups === null ? (
            <FoodGrid items={results} basePath={basePath} showDensity={sort === "density"}>
              {t("results")}
            </FoodGrid>
          ) : (
            groups.map((g) => (
              <section key={g.id} aria-labelledby={`grupo-${g.id}`} className="flex flex-col gap-4">
                <GroupHeading
                  id={`grupo-${g.id}`}
                  image={g.image}
                  title={g.title}
                  count={t("groupCount", { count: g.items.length })}
                />
                <FoodGrid
                  items={g.items}
                  basePath={basePath}
                  showCategory={section === "all"}
                  showDensity={sort === "density"}
                />
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
