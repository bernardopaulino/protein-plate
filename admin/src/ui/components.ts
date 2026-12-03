import { hbar, icon, type IconName } from "./charts";
import { num } from "../format";
import { escapeHtml, srOnly } from "./html";

/**
 * The pages' shared building blocks (adapted from the Rejection Quest back office): states, pills,
 * banner notices, cards with a header, the stats strip, the details grid, the "⋯" menu, the empty
 * list, the filter bar, bar lists and tables. All without JavaScript: menus open with the HTML
 * `popover` attribute and list sorting uses links. Arguments named `html` (or documented as such)
 * come already escaped; everything else is escaped here.
 */

export type Status = "ok" | "attention" | "info";

const STATUS_ICON: Record<Status, IconName> = { ok: "ok", attention: "attention", info: "info" };

const STATUS_WORD: Record<Status, string> = {
  ok: "Normal",
  attention: "Atenção",
  info: "Informativo",
};

/** A state: an icon and a word, never color alone. */
export function statusChip(status: Status, word = STATUS_WORD[status]): string {
  return `<p class="status status-${status}">${icon(STATUS_ICON[status])}<span>${escapeHtml(word)}</span></p>`;
}

/** A pill's tone: the dot on the left reinforces the word, never replaces it. */
export type Tone = "ok" | "attention" | "neutral" | "quiet";

/** A status pill ("● Onboarding feito"). */
export function pill(text: string, tone: Tone = "neutral"): string {
  return `<span class="pill pill-${tone}"><span class="pill-dot" aria-hidden="true"></span>${escapeHtml(text)}</span>`;
}

/** A name's initial, in a circle (decorative: the name is always next to it). */
export function avatar(name: string, size: "small" | "large" = "small"): string {
  const initial = [...name.trim()][0]?.toLocaleUpperCase("pt-PT") ?? "?";
  return `<span class="avatar avatar-${size}" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

/** A banner notice at the top of the content (`html` comes already escaped). */
export function alertBanner(
  title: string,
  html: string,
  tone: Status = "info",
  { live = false }: { live?: boolean } = {},
): string {
  return `<div class="alert alert-${tone}"${live ? ' role="status"' : ""}>${icon(STATUS_ICON[tone])}<div class="alert-text"><p class="alert-title">${escapeHtml(title)}</p>${html ? `<p>${html}</p>` : ""}</div></div>`;
}

/** A link with an arrow ("Todos →"). */
export function arrowLink(href: string, label: string): string {
  return `<a class="arrow-link" href="${escapeHtml(href)}">${escapeHtml(label)}${icon("arrow-right")}</a>`;
}

/**
 * A card with a header (the title and, on the right, a link or a note) and the content; `flush`
 * makes the content touch the edges (lists and tables).
 */
export function card({
  id,
  title,
  aside = "",
  body,
  flush = false,
}: {
  id: string;
  title: string;
  /** To the right of the title (prebuilt HTML). */
  aside?: string;
  body: string;
  flush?: boolean;
}): string {
  return `<section class="card${flush ? " card-flush" : ""}" id="${escapeHtml(id)}" aria-labelledby="h-${escapeHtml(id)}">
<div class="card-head"><h2 id="h-${escapeHtml(id)}">${escapeHtml(title)}</h2>${aside}</div>
${flush ? body : `<div class="card-body">${body}</div>`}
</section>`;
}

/** A short note to the right of a card's title. */
export function cardMeta(text: string): string {
  return `<p class="card-meta">${escapeHtml(text)}</p>`;
}

/** A stats strip cell: the icon and the name, the number and the lines below it. */
export function stripCell({
  id,
  iconName,
  label,
  figure,
  lines,
}: {
  id: string;
  iconName: IconName;
  label: string;
  /** The number (already escaped HTML). */
  figure: string;
  /** The lines below the number (already escaped HTML), most to least important. */
  lines: readonly string[];
}): string {
  return `<article class="strip-cell" aria-labelledby="${id}">
<h3 id="${id}" class="strip-label">${icon(iconName)}<span>${escapeHtml(label)}</span></h3>
<p class="strip-figure">${figure}</p>
${lines.map((line, i) => `<p class="${i === 0 ? "strip-line" : "strip-detail"}">${line}</p>`).join("")}
</article>`;
}

/** The stats strip: cells side by side in a single card, with dividers. */
export function strip(cells: readonly string[], label: string): string {
  return `<section class="strip" aria-label="${escapeHtml(label)}">${cells.join("\n")}</section>`;
}

/** A detail page's details, in label and value columns (the value comes already escaped). */
export function detailsGrid(items: readonly (readonly [string, string])[]): string {
  return `<dl class="details">${items
    .map(([term, value]) => `<div><dt>${escapeHtml(term)}</dt><dd>${value}</dd></div>`)
    .join("")}</dl>`;
}

/** A menu entry: a link or a form (POST, with the token already in `html`). */
export type MenuItem =
  { kind: "link"; label: string; href: string; danger?: boolean } | { kind: "form"; html: string };

/**
 * The "⋯" menu of a row or a detail page: opens with `popovertarget`, without JavaScript, and
 * closes with Esc or a tap outside. The id must be unique on the page.
 */
export function moreMenu(id: string, label: string, items: readonly MenuItem[]): string {
  const entries = items
    .map((item) =>
      item.kind === "link"
        ? `<a class="menu-item${item.danger ? " menu-danger" : ""}" href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`
        : item.html,
    )
    .join("");
  return `<button type="button" class="icon-button" popovertarget="${escapeHtml(id)}" aria-label="${escapeHtml(label)}">${icon("more")}</button><div class="menu" id="${escapeHtml(id)}" popover>${entries}</div>`;
}

/** An empty list: the icon in a square, the title and the sentence. */
export function emptyState(iconName: IconName, title: string, text: string): string {
  return `<div class="empty"><span class="empty-icon">${icon(iconName)}</span><p class="empty-title">${escapeHtml(title)}</p><p class="empty-text">${escapeHtml(text)}</p></div>`;
}

/**
 * A dashboard block: the title on the page and, below it, the cards (`subHtml` already escaped). To
 * the right of the title, `asideHtml`: the block's period and state (prebuilt HTML).
 */
export function row(
  id: string,
  title: string,
  subHtml: string,
  body: string,
  asideHtml = "",
): string {
  return `<section class="row" id="${id}" aria-labelledby="h-${id}">
<div class="row-head"><div class="row-title"><h2 id="h-${id}">${escapeHtml(title)}</h2>${subHtml ? `<p class="row-sub">${subHtml}</p>` : ""}</div>${asideHtml ? `<div class="row-aside">${asideHtml}</div>` : ""}</div>
${body}
</section>`;
}

/**
 * A block's period ("Últimos 7 · 14 · 30 · 90 dias"): links with the selected one marked
 * (aria-current), without JavaScript.
 */
export function rangeControl(
  id: string,
  label: string,
  unit: string,
  options: readonly number[],
  selected: number,
  href: (value: number) => string,
): string {
  const links = options
    .map((value) => {
      const current = value === selected;
      return `<li><a href="${escapeHtml(href(value))}"${current ? ' aria-current="true"' : ""}>${value}${srOnly(` ${unit}`)}</a></li>`;
    })
    .join("");
  return `<div class="range" role="group" aria-labelledby="${id}"><span class="range-label" id="${id}">${escapeHtml(label)}</span><ul class="segmented">${links}</ul><span class="range-unit" aria-hidden="true">${escapeHtml(unit)}</span></div>`;
}

/** A detail page's tabs: links, with the current one marked (aria-current). */
export function tabs(
  label: string,
  items: readonly { label: string; href: string; current: boolean; count?: number }[],
): string {
  return `<nav class="tabs" aria-label="${escapeHtml(label)}"><ul>${items
    .map(
      (t) =>
        `<li><a href="${escapeHtml(t.href)}"${t.current ? ' aria-current="page"' : ""}>${escapeHtml(t.label)}${t.count === undefined ? "" : ` <span class="tab-count">${num(t.count)}</span>`}</a></li>`,
    )
    .join("")}</ul></nav>`;
}

/** When a read fails, the rest of the page still renders. */
export const FAILED_NOTE = `<p class="note">Não foi possível ler estes dados. Recarrega a página.</p>`;

export function note(text: string): string {
  return `<p class="note">${escapeHtml(text)}</p>`;
}

/** A row of a bar list: the name, the bar and the value (already formatted). */
export interface BarItem {
  label: string;
  /** The value that sets the bar's length. */
  value: number;
  /** What's written (by default, the value). */
  text?: string;
  /** A note below the name (e.g. the food's category). */
  sub?: string;
  /** A link on the name. */
  href?: string;
}

/**
 * A distribution as a list of horizontal bars, all on the scale of the largest value: the names on
 * the left, the bar and the number on the right (never the bar alone). `caption` says what it
 * counts, for screen readers.
 */
export function barList(items: readonly BarItem[], caption: string): string {
  const max = Math.max(0, ...items.map((i) => i.value));
  return `<ul class="bars" aria-label="${escapeHtml(caption)}">${items
    .map((item) => {
      const name = item.href
        ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`
        : escapeHtml(item.label);
      return `<li><span class="bar-label"><span class="bar-name">${name}</span>${item.sub ? `<span class="bar-sub">${escapeHtml(item.sub)}</span>` : ""}</span>${hbar(max > 0 ? item.value / max : 0)}<span class="bar-value">${escapeHtml(item.text ?? num(item.value))}</span></li>`;
    })
    .join("")}</ul>`;
}

/**
 * A filter in a select box (applied with the form's button). The first option says what the filter
 * picks ("Todas as categorias").
 */
export function selectField(
  name: string,
  label: string,
  options: readonly { value: string; label: string }[],
  selected: string,
): string {
  const id = `f-${name}`;
  return `<div class="field"><label class="visually-hidden" for="${id}">${escapeHtml(label)}</label><span class="select"><select id="${id}" name="${escapeHtml(name)}">${options
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}"${o.value === selected ? " selected" : ""}>${escapeHtml(o.label)}</option>`,
    )
    .join("")}</select></span></div>`;
}

/** A list's search field, with the magnifier. */
export function searchField(label: string, value: string, maxLength: number): string {
  return `<div class="field field-search"><label class="visually-hidden" for="q">${escapeHtml(label)}</label><span class="search-box">${icon("search")}<input id="q" name="q" type="search" value="${escapeHtml(value)}" maxlength="${maxLength}" placeholder="${escapeHtml(label)}" autocomplete="off" spellcheck="false"></span></div>`;
}

/**
 * The bar above a list: search and filters in a single form (GET), the button, "Limpar" when there
 * are filters and, on the right, how many are shown.
 */
export function toolbar({
  action,
  fields,
  submit = "Aplicar",
  clear,
  hidden = [],
  count,
}: {
  action: string;
  fields: readonly string[];
  submit?: string;
  /** The URL without filters, when any is selected. */
  clear?: string;
  /** Hidden fields the form keeps (e.g. the table sort). */
  hidden?: readonly { name: string; value: string }[];
  /** How many are shown (already escaped HTML). */
  count: string;
}): string {
  return `<div class="toolbar"><form class="filters" method="get" action="${escapeHtml(action)}" role="search">
${fields.join("\n")}
${hidden.map((h) => `<input type="hidden" name="${escapeHtml(h.name)}" value="${escapeHtml(h.value)}">`).join("")}
<div class="filter-actions"><button type="submit" class="button">${escapeHtml(submit)}</button>${clear ? `<a class="link-button" href="${escapeHtml(clear)}">Limpar</a>` : ""}</div>
</form>${count ? `<p class="result-count">${count}</p>` : ""}</div>`;
}

/**
 * The header of a column that sorts the list: a link; the selected column has aria-sort and the
 * arrow, the others the lighter double arrow.
 */
export function sortHeader(
  label: string,
  href: string,
  current: boolean,
  { numeric = false, ascending = false }: { numeric?: boolean; ascending?: boolean } = {},
): string {
  const sort = current ? ` aria-sort="${ascending ? "ascending" : "descending"}"` : "";
  const arrow = current
    ? icon("arrow-down").replace('class="icon"', `class="icon${ascending ? " is-up" : ""}"`)
    : icon("chevrons");
  return `<th scope="col" class="sortable${numeric ? " num" : ""}"${sort}><a href="${escapeHtml(href)}"${current ? ' aria-current="true"' : ""}>${escapeHtml(label)}${arrow}</a></th>`;
}

/** A horizontal scroll container (the page never scrolls sideways); focusable for the keyboard. */
export function tableScroll(label: string, table: string): string {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${escapeHtml(label)}">${table}</div>`;
}

/** A cell: a number (with the zero mark) or prebuilt HTML. */
export type Cell = number | { html: string };

/** A simple data table with a caption: the first column is each row's name. */
export function dataTable(
  caption: string,
  columns: readonly string[],
  rows: readonly { head: string; cells: readonly Cell[] }[],
): string {
  const head = columns
    .map((column, i) => `<th scope="col"${i > 0 ? ' class="num"' : ""}>${escapeHtml(column)}</th>`)
    .join("");
  const body = rows
    .map(({ head: rowHead, cells }) => {
      const tds = cells
        .map((cell) =>
          typeof cell === "number"
            ? `<td class="num${cell === 0 ? " zero" : ""}">${num(cell)}</td>`
            : `<td class="num">${cell.html}</td>`,
        )
        .join("");
      return `<tr><th scope="row">${rowHead}</th>${tds}</tr>`;
    })
    .join("");
  return tableScroll(
    caption,
    `<table><caption>${escapeHtml(caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`,
  );
}

/** A chart's data, opened on demand. */
export function dataDetails(summary: string, content: string): string {
  return `<details class="data"><summary>${escapeHtml(summary)}</summary>${content}</details>`;
}

/** A list's pagination: "Página 2 de 5" and the Anterior and Seguinte buttons. */
export function pager(page: number, pages: number, href: (page: number) => string): string {
  if (pages <= 1) return "";
  const prev =
    page > 1
      ? `<a class="button button-secondary" href="${escapeHtml(href(page - 1))}" rel="prev">Anterior</a>`
      : "";
  const next =
    page < pages
      ? `<a class="button button-secondary" href="${escapeHtml(href(page + 1))}" rel="next">Seguinte</a>`
      : "";
  return `<nav class="pager" aria-label="Páginas"><p>Página ${num(page)} de ${num(pages)}</p><div class="pager-actions">${prev}${next}</div></nav>`;
}

/** A muted dash, for what has no value. */
export const DASH = `<span class="muted">—</span>`;
