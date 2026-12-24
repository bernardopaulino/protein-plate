"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { RecipeRow } from "@/components/protein/recipe-row";
import type { Meal } from "@/domain/meals";
import { cn } from "@/lib/cn";

export interface LibraryRecipe {
  id: string;
  title: string;
  meal: Meal;
  proteinPerServingG: number;
  prepMinutes: number;
}

type Tab = "saved" | "recent";

/**
 * The person's recipes: the saved ones and the recent ones (everything they generated), in two
 * tabs. Opens on the saved ones, if there are any.
 */
export function RecipeLibrary({
  recent,
  saved,
}: {
  recent: LibraryRecipe[];
  saved: LibraryRecipe[];
}) {
  const t = useTranslations("recipes");
  const td = useTranslations("recipes.detail");
  const tm = useTranslations("meals");
  const [tab, setTab] = useState<Tab>(saved.length > 0 ? "saved" : "recent");

  if (saved.length === 0 && recent.length === 0) {
    return <p className="text-muted">{t("recentEmpty")}</p>;
  }

  const tabs = [
    { id: "saved", label: t("saved"), list: saved, empty: t("savedEmpty") },
    { id: "recent", label: t("recent"), list: recent, empty: t("recentEmpty") },
  ] as const;
  const current = tabs[tab === "saved" ? 0 : 1];

  return (
    <Tabs.Root value={tab} onValueChange={(next: Tab) => setTab(next)}>
      <Tabs.List
        activateOnFocus
        aria-label={t("tabs")}
        className="flex gap-6 border-b border-border"
      >
        {tabs.map((item) => (
          <Tabs.Tab
            key={item.id}
            value={item.id}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-2 font-semibold transition-colors duration-200",
              tab === item.id
                ? "border-text text-text"
                : "border-transparent text-muted hover:text-text",
            )}
          >
            {item.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {/* One panel for both: two would share the screen for a moment when switching */}
      <Tabs.Panel key={tab} value={tab}>
        {current.list.length === 0 ? (
          <p className="py-5 text-muted">{current.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {current.list.map((r) => (
              <li key={r.id}>
                <RecipeRow
                  href={`/receitas/${r.id}`}
                  title={r.title}
                  detail={`${tm(r.meal)} · ${td("time", { minutes: r.prepMinutes })}`}
                  protein={r.proteinPerServingG}
                />
              </li>
            ))}
          </ul>
        )}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
