"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useState } from "react";
import { HeroBar, ScreenHero } from "@/components/layout/screen-hero";
import { FoodCard } from "@/components/protein/food-card";
import { HeroChoices } from "@/components/ui/hero-choices";
import { Input } from "@/components/ui/input";
import {
  STATE_KEY,
  groupItems,
  savedSection,
  searchIndex,
  searchItems,
  sectionIndex,
  type SectionFilter,
} from "./catalog-filters";
import type { CatalogItem, CatalogSection } from "./catalog-types";
import { useSoftNavigation } from "./use-soft-navigation";

function FoodGrid({
  items,
  basePath,
  label,
}: {
  items: CatalogItem[];
  /** "/alimentos" (or "/en/alimentos"): each line links to basePath/id */
  basePath: string;
  /** Names the list when no heading does (search results). */
  label?: string;
}) {
  return (
    <ul
      className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
      aria-label={label}
    >
      {items.map((item) => (
        // Off screen, the browser neither lays out nor paints the line (there are 147)
        <li
          key={item.id}
          className="min-w-0 [contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]"
        >
          <FoodCard
            name={item.name}
            portion={item.portion}
            protein={item.protein}
            href={`${basePath}/${item.id}`}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * Catalog: the search and the form's 5 sections on the green block; below, the foods grouped by
 * subgroup (or by section in "Todos"), highest protein first. The rules live in catalog-filters.ts.
 */
export function CatalogBrowser({
  items,
  sections,
  basePath,
  note,
}: {
  items: CatalogItem[];
  sections: CatalogSection[];
  basePath: string;
  /** Where the values come from. */
  note: string;
}) {
  const t = useTranslations("catalog");
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<SectionFilter>("all");

  useEffect(() => {
    try {
      const saved = savedSection(
        sessionStorage.getItem(STATE_KEY),
        sections.map((s) => s.id),
      );
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser only, after hydration
      if (saved) setSection(saved);
    } catch {
      // storage blocked: start from "Todos"
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  }, []);

  const chooseSection = (next: SectionFilter) => {
    setSection(next);
    try {
      sessionStorage.setItem(STATE_KEY, next);
    } catch {
      // ignore
    }
  };

  const searching = query.trim() !== "";
  const sectionOf = useMemo(() => sectionIndex(sections), [sections]);
  // The search index is only built when there is a search
  const index = useMemo(() => (searching ? searchIndex(items) : null), [items, searching]);
  const found = useMemo(
    () => (index ? searchItems(items, index, query) : null),
    [items, index, query],
  );
  const groups = useMemo(
    () => groupItems(items, section, sections, sectionOf),
    [items, section, sections, sectionOf],
  );
  const softNav = useSoftNavigation();

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-6 pb-8 lg:grid-cols-[minmax(20rem,5fr)_minmax(0,7fr)] lg:items-start xl:gap-x-20">
      <ScreenHero className="lg:sticky lg:top-24">
        <HeroBar title={t("title")} />
        <p className="text-2xl font-semibold tracking-[-0.03em]">{t("question")}</p>
        <div className="relative mt-4 text-text">
          <label htmlFor={searchId} className="sr-only">
            {t("search")}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          />
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            className="h-13 pr-12 pl-12"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-text focus-visible:outline-primary!"
            >
              <X aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
        <HeroChoices
          aria-label={t("sections")}
          options={[
            { value: "all", label: t("all") },
            ...sections.map((s) => ({ value: s.id, label: s.title })),
          ]}
          // Searching looks through every section: none is chosen
          value={searching ? null : section}
          onChange={chooseSection}
          disabled={searching}
          className="mt-3"
        />
      </ScreenHero>

      <div className="min-w-0">
        <p aria-live="polite" className="pb-2 text-sm font-semibold text-muted empty:hidden">
          {found ? t("count", { count: found.length }) : null}
        </p>
        <div
          key={found ? "search" : section}
          className="flex animate-in flex-col gap-10 duration-200 ease-out fade-in-0"
          {...softNav}
        >
          {found ? (
            <FoodGrid items={found} basePath={basePath} label={t("results")} />
          ) : (
            groups.map((g) => (
              <section key={g.id} aria-labelledby={`grupo-${g.id}`}>
                <h2 id={`grupo-${g.id}`} className="pb-2 text-sm font-semibold text-muted">
                  {g.title} · {t("count", { count: g.items.length })}
                </h2>
                <FoodGrid items={g.items} basePath={basePath} />
              </section>
            ))
          )}
        </div>
        <p className="mt-10 text-sm text-muted">{note}</p>
      </div>
    </div>
  );
}
