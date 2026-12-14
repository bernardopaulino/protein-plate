import { escapeHtml } from "./html";

/**
 * Inline SVG charts, rendered on the server, as in the Rejection Quest back office. The CSP rejects
 * inline styles but not SVG geometry attributes: positions are percentages of the width (the chart
 * stretches with the card) and heights are exact pixels. Colors come from the classes in
 * styles.css. Each mark has a <title> (shown on hover, without JavaScript); the values are also in
 * each chart's table, which is what screen readers read.
 */

/** Short attributes: three decimal places are enough for percentages and pixels. */
const fmt = (value: number) => String(Number(value.toFixed(3)));

export interface Column {
  value: number;
  /** The hover text (the day or week and the value). */
  title: string;
  /** Day or week still in progress: lighter. */
  partial?: boolean;
  /** Needs attention (operations): in the warning color. */
  attention?: boolean;
}

/**
 * The radius of the column tops; the base stays straight (the bottom rounding falls outside the
 * area and is clipped).
 */
const TOP_RADIUS = 3;

/** Columns from zero, one per day or week, oldest to current. */
export function columnChart(
  columns: readonly Column[],
  {
    height,
    fill = 0.62,
    grid = true,
    label,
  }: {
    /** Height of the chart area, in pixels. */
    height: number;
    /** The share of each interval the column takes up (the rest is spacing). */
    fill?: number;
    /** What the chart shows, for screen readers. */
    label: string;
    /** The dashed line at the top of the scale (omitted in the small operations charts). */
    grid?: boolean;
  },
): string {
  const top = Math.max(1, ...columns.map((c) => c.value));
  const slot = 100 / Math.max(columns.length, 1);
  const width = slot * fill;
  const marks = columns
    .map((column, i) => {
      let bar = "";
      if (column.value > 0) {
        // Exact height; a value above zero never disappears (at least 2 px)
        const h = Math.max((column.value / top) * height, 2);
        const classes = [
          "mark",
          column.partial ? "partial" : "",
          column.attention ? "attention" : "",
        ]
          .filter(Boolean)
          .join(" ");
        bar = `<rect class="${classes}" x="${fmt(i * slot + (slot - width) / 2)}%" y="${fmt(height - h)}" width="${fmt(width)}%" height="${fmt(h + TOP_RADIUS)}" rx="${TOP_RADIUS}"/>`;
      }
      // The hover area is the whole interval, not just the column
      return `<g><title>${escapeHtml(column.title)}</title><rect class="hit" x="${fmt(i * slot)}%" y="0" width="${fmt(slot)}%" height="${height}"/>${bar}</g>`;
    })
    .join("");
  return `<svg class="columns" width="100%" height="${height}" role="img" aria-label="${escapeHtml(label)}">${grid ? `<line class="gridline" x1="0" y1="0.5" x2="100%" y2="0.5"/>` : ""}${marks}<line class="baseline" x1="0" y1="${fmt(height - 0.5)}" x2="100%" y2="${fmt(height - 0.5)}"/></svg>`;
}

/** A horizontal bar on its track (the full track is the list's maximum). */
export function hbar(fraction: number): string {
  const width = fmt(Math.min(Math.max(fraction, 0), 1) * 100);
  const mark = fraction <= 0 ? "" : `<rect class="mark" width="${width}%" height="8" rx="4"/>`;
  return `<svg class="hbar" width="100%" height="8" aria-hidden="true" focusable="false"><rect class="track" width="100%" height="8" rx="4"/>${mark}</svg>`;
}

export type IconName =
  | "ok"
  | "attention"
  | "info"
  | "panel"
  | "users"
  | "recipe"
  | "food"
  | "spark"
  | "heart"
  | "menu"
  | "close"
  | "chevrons"
  | "more"
  | "arrow-right"
  | "arrow-down"
  | "external"
  | "search"
  | "logout"
  | "server"
  | "clock"
  | "gauge";

/** The stroke of the line icons (the frame's, the lists' and the actions'). */
const LINE = `fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;

/** Drawn icons (16 × 16, stroke of 1.5 to 2), in the color of the adjacent text. */
const ICONS: Record<IconName, string> = {
  ok: `<path d="M3.4 8.6 6.5 11.6 12.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  attention: `<path d="M8 2.2 14.6 13.8H1.4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6.3v3.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.8" r="1" fill="currentColor"/>`,
  info: `<circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7.2v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="4.8" r="1" fill="currentColor"/>`,
  panel: `<g ${LINE}><rect x="2.25" y="2.25" width="4.75" height="4.75" rx="1.2"/><rect x="9" y="2.25" width="4.75" height="4.75" rx="1.2"/><rect x="2.25" y="9" width="4.75" height="4.75" rx="1.2"/><rect x="9" y="9" width="4.75" height="4.75" rx="1.2"/></g>`,
  users: `<g ${LINE}><circle cx="6" cy="5.4" r="2.4"/><path d="M1.8 13.6c.5-2.4 2.1-3.7 4.2-3.7s3.7 1.3 4.2 3.7"/><path d="M10.4 3.2a2.3 2.3 0 0 1 0 4.4"/><path d="M11.9 10.1c1.2.5 2 1.6 2.3 3.5"/></g>`,
  recipe: `<g ${LINE}><path d="M2 7.5h12a6 6 0 0 1-12 0Z"/><path d="M5.5 5.2c0-1 .9-1.2.9-2.2M8.5 5.2c0-1 .9-1.2.9-2.2"/></g>`,
  food: `<g ${LINE}><path d="M3 13c0-5.5 3.5-9.2 10-10-.4 6.4-4.3 10-10 10Z"/><path d="M3 13 9 7"/></g>`,
  spark: `<g ${LINE}><path d="M8 1.8v3M8 11.2v3M1.8 8h3M11.2 8h3"/><path d="M8 5.2 9 7l1.8 1L9 9l-1 1.8L7 9 5.2 8 7 7Z"/></g>`,
  server: `<g ${LINE}><rect x="2.25" y="2.5" width="11.5" height="4.5" rx="1.2"/><rect x="2.25" y="9" width="11.5" height="4.5" rx="1.2"/><path d="M5 4.75h.01M5 11.25h.01"/></g>`,
  clock: `<g ${LINE}><circle cx="8" cy="8" r="6"/><path d="M8 4.6V8l2.3 1.5"/></g>`,
  gauge: `<g ${LINE}><path d="M2.4 11.6a6 6 0 1 1 11.2 0"/><path d="M8 9.2 10.8 5.6"/><circle cx="8" cy="9.6" r=".6"/></g>`,
  heart: `<path d="M8 13.4S2.2 10 2.2 6a3 3 0 0 1 5.8-1.2A3 3 0 0 1 13.8 6C13.8 10 8 13.4 8 13.4Z" ${LINE}/>`,
  menu: `<path d="M2.5 4h11M2.5 8h11M2.5 12h11" ${LINE}/>`,
  close: `<path d="M4 4l8 8M12 4l-8 8" ${LINE}/>`,
  chevrons: `<path d="M5.5 6.2 8 3.7l2.5 2.5M5.5 9.8 8 12.3l2.5-2.5" ${LINE}/>`,
  more: `<circle cx="3.5" cy="8" r="1.25" fill="currentColor"/><circle cx="8" cy="8" r="1.25" fill="currentColor"/><circle cx="12.5" cy="8" r="1.25" fill="currentColor"/>`,
  "arrow-right": `<path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" ${LINE}/>`,
  "arrow-down": `<path d="M8 3v9.5M4.5 9 8 12.5 11.5 9" ${LINE}/>`,
  external: `<g ${LINE}><path d="M9.5 2.5h4v4"/><path d="M13.5 2.5 7.5 8.5"/><path d="M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"/></g>`,
  search: `<g ${LINE}><circle cx="7" cy="7" r="4.4"/><path d="m10.3 10.3 3.3 3.3"/></g>`,
  logout: `<g ${LINE}><path d="M6.2 2.5H3.6a1.1 1.1 0 0 0-1.1 1.1v8.8a1.1 1.1 0 0 0 1.1 1.1h2.6"/><path d="M10.2 5 13.2 8l-3 3"/><path d="M13 8H6.3"/></g>`,
};

export function icon(name: IconName): string {
  return `<svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
}
