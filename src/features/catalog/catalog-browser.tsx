"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  STATE_KEY,
  groupItems,
  savedSection,
  searchIndex,
  searchItems,
  sectionCounts,
  sectionIndex,
  type SectionFilter,
} from "./catalog-filters";
import { FoodGrid, GroupHeading, SectionTiles } from "./catalog-parts";
import type { CatalogItem, CatalogSection } from "./catalog-types";
import { useSoftNavigation } from "./use-soft-navigation";

/**
 * Catalog: a search and the form's 5 sections; the foods grouped by subgroup (or by section in
 * "Todos"), highest protein first. The rules live in catalog-filters.ts.
 */
export function CatalogBrowser({
  items,
  sections: sectionList,
  basePath,
}: {
  items: CatalogItem[];
  sections: CatalogSection[];
  basePath: string;
}) {
  const t = useTranslations("catalog");
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<SectionFilter>("all");

  useEffect(() => {
    try {
      const saved = savedSection(
        sessionStorage.getItem(STATE_KEY),
        sectionList.map((s) => s.id),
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
  const sectionOf = useMemo(() => sectionIndex(sectionList), [sectionList]);
  const counts = useMemo(() => sectionCounts(items, sectionOf), [items, sectionOf]);
  // The search index is only built when there is a search
  const index = useMemo(() => (searching ? searchIndex(items) : null), [items, searching]);
  const found = useMemo(
    () => (index ? searchItems(items, index, query) : null),
    [items, index, query],
  );
  const groups = useMemo(
    () => groupItems(items, section, sectionList, sectionOf),
    [items, section, sectionList, sectionOf],
  );
  const softNav = useSoftNavigation();

  const sections: SectionFilter[] = ["all", ...sectionList.map((s) => s.id)];
  const sectionInfo = (s: SectionFilter) =>
    s === "all"
      ? { title: t("all"), icon: "misc:all" as const }
      : (sectionList.find((x) => x.id === s) ?? { title: s, icon: "misc:all" as const });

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
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-track hover:text-text"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      <SectionTiles
        sections={sections}
        value={section}
        onChange={chooseSection}
        counts={counts}
        info={sectionInfo}
        disabled={searching}
      />

      <p aria-live="polite" className="text-sm text-muted empty:hidden">
        {found ? t("count", { count: found.length }) : null}
      </p>

      {found?.length === 0 ? (
        <Button variant="secondary" className="self-start" onClick={() => setQuery("")}>
          {t("clearSearch")}
        </Button>
      ) : (
        <div
          key={found ? "search" : section}
          className="flex animate-in flex-col gap-10 duration-200 ease-out fade-in-0 slide-in-from-bottom-2"
          {...softNav}
        >
          {found ? (
            <FoodGrid items={found} basePath={basePath} label={t("results")} />
          ) : (
            groups.map((g) => (
              <section key={g.id} aria-labelledby={`grupo-${g.id}`} className="flex flex-col gap-4">
                <GroupHeading
                  id={`grupo-${g.id}`}
                  icon={g.icon}
                  title={g.title}
                  count={t("groupCount", { count: g.items.length })}
                />
                <FoodGrid items={g.items} basePath={basePath} />
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
