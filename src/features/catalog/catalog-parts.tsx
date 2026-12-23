"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Select } from "@/components/ui/select";
import { UiIcon, type UiIconName } from "@/components/ui-icon";
import { FoodCard } from "@/components/protein/food-card";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import type { CatalogItem } from "./catalog-types";
import type { SectionFilter } from "./catalog-filters";

/* Catalog building blocks (catalog-browser.tsx): selects, the card grid and the group headings. */

/** A filter: the native select, tinted while it narrows the list. */
export function SelectPill<T extends string>({
  label,
  value,
  onChange,
  options,
  active,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  active: boolean;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Select
        id={id}
        value={value}
        onChange={(e) => {
          const option = options.find((o) => o.value === e.target.value);
          if (option) onChange(option.value);
        }}
        className={active ? "border-primary bg-primary-soft hover:border-primary" : undefined}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function FoodGrid({
  items,
  basePath,
  children,
  showCategory = true,
  showDensity = false,
}: {
  items: CatalogItem[];
  /** "/alimentos" (or "/en/alimentos"): the card links to basePath/id */
  basePath: string;
  children?: ReactNode;
  /** Within a subgroup the category repeats the heading: preparation only. */
  showCategory?: boolean;
  /** "Mais proteína por caloria" sort: the card shows how much (instead of the category) */
  showDensity?: boolean;
}) {
  const te = useTranslations("ease");
  const tc = useTranslations("catalog");
  const lang = HTML_LANG[useLocale()];
  return (
    <ul
      className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
      aria-label={typeof children === "string" ? children : undefined}
    >
      {items.map((item) => (
        // Off screen, the browser neither lays out nor paints the card (there are 168)
        <li
          key={item.id}
          className="min-w-0 [contain-intrinsic-size:auto_5.5rem] [content-visibility:auto]"
        >
          <FoodCard
            name={item.name}
            portionLabel={item.portion}
            protein={item.protein}
            meta={
              showDensity
                ? tc("densityCard", { grams: formatProtein(item.density, lang) })
                : showCategory
                  ? `${item.category} · ${te(`${item.ease}`)}`
                  : te(`${item.ease}`)
            }
            href={`${basePath}/${item.id}`}
            renderLink={({ href, className, children: content }) => (
              <a href={href} className={className} data-soft-nav="">
                {content}
              </a>
            )}
          />
        </li>
      ))}
    </ul>
  );
}

export function GroupHeading({
  id,
  icon,
  title,
  count,
}: {
  id: string;
  icon: UiIconName;
  title: string;
  count: string;
}) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-lg font-bold">
      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft">
        <UiIcon name={icon} className="text-primary" />
      </span>
      <span>{title}</span>
      <span className="text-sm font-semibold text-muted tabular">{count}</span>
    </h2>
  );
}

/** The sections: buttons that always fit on screen; inactive while searching (it covers all). */
export function SectionTiles({
  sections,
  value,
  onChange,
  counts,
  info,
  disabled,
}: {
  sections: SectionFilter[];
  value: SectionFilter;
  onChange: (section: SectionFilter) => void;
  counts: ReadonlyMap<SectionFilter, number>;
  info: (section: SectionFilter) => { title: string; icon: UiIconName };
  disabled: boolean;
}) {
  const t = useTranslations("catalog");
  const labelId = useId();
  return (
    <RadioGroup
      aria-labelledby={labelId}
      // Searching looks through every section: none is chosen
      value={disabled ? null : value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
      disabled={disabled}
      className={cn(
        "transition-opacity duration-200",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <p id={labelId} className="sr-only">
        {t("sections")}
      </p>
      <div className="flex flex-wrap gap-2">
        {sections.map((s) => {
          const on = value === s && !disabled;
          return (
            <Radio.Root
              key={s}
              value={s}
              className={cn(
                "relative inline-flex min-h-11 cursor-default items-center gap-2 rounded-control border py-1.5 pr-4 pl-3 text-left transition-[border-color,background-color] duration-200 ease-out select-none",
                on
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface hover:border-primary/60",
              )}
            >
              <UiIcon name={info(s).icon} className={on ? "text-on-primary" : undefined} />
              <span className="font-semibold">{info(s).title}</span>
              <span className={cn("text-sm tabular", on ? "opacity-85" : "text-muted")}>
                {counts.get(s) ?? 0}
              </span>
            </Radio.Root>
          );
        })}
      </div>
    </RadioGroup>
  );
}
