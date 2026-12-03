"use client";

import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Illustration } from "@/components/illustration";
import { FoodCard } from "@/components/protein/food-card";
import { formatProtein } from "@/domain/protein";
import { HTML_LANG } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { catalogImage, type CatalogItem } from "./catalog-types";
import type { SectionFilter } from "./catalog-filters";

/* As peças do catálogo (catalog-browser.tsx): seletores, a grelha de cartões e os títulos dos grupos. */

/** Um seletor nativo com cara de botão (acessível e sem nada a sair do ecrã). */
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
    <div className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => {
          const option = options.find((o) => o.value === e.target.value);
          if (option) onChange(option.value);
        }}
        className={cn(
          "h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-full border pr-10 pl-4 text-sm font-semibold transition-colors duration-200",
          active
            ? "border-primary bg-primary-soft text-text"
            : "border-border bg-surface text-text hover:border-primary/50",
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
      />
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
  /** "/alimentos" (ou "/en/alimentos"): o cartão leva a basePath/id */
  basePath: string;
  children?: ReactNode;
  /** Dentro de um subgrupo a categoria repete o título: só a preparação. */
  showCategory?: boolean;
  /** Ordem "Mais proteína por caloria": o cartão diz quanto (em vez da categoria) */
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
        // Fora do ecrã, o browser não calcula nem pinta o cartão (são 168)
        <li
          key={item.id}
          className="min-w-0 [contain-intrinsic-size:auto_5.5rem] [content-visibility:auto]"
        >
          <FoodCard
            image={catalogImage(item)}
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
  image,
  title,
  count,
}: {
  id: string;
  image: string | undefined;
  title: string;
  count: string;
}) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-lg font-bold">
      {image ? (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft">
          <Illustration src={image} size={28} />
        </span>
      ) : null}
      <span>{title}</span>
      <span className="text-sm font-semibold text-muted tabular">{count}</span>
    </h2>
  );
}

/** As secções: botões que cabem sempre no ecrã; com pesquisa ficam inativas (a pesquisa é em tudo). */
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
  info: (section: SectionFilter) => { title: string; image: string | undefined };
  disabled: boolean;
}) {
  const t = useTranslations("catalog");
  const labelId = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      aria-disabled={disabled || undefined}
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
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={disabled ? -1 : undefined}
              onClick={() => onChange(s)}
              className={cn(
                "relative inline-flex min-h-12 items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-left transition-[border-color,background-color] duration-200 ease-out",
                on
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface hover:border-primary/60",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-bg">
                <Illustration src={info(s).image} size={26} />
              </span>
              <span className="font-semibold">{info(s).title}</span>
              <span className={cn("text-sm tabular", on ? "opacity-85" : "text-muted")}>
                {counts.get(s) ?? 0}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
