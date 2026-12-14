/** Back office numbers, percentages, money and dates, in Portuguese and always in UTC. */

export const DAY_MS = 86_400_000;

const integer = new Intl.NumberFormat("pt-PT");
const oneDecimal = new Intl.NumberFormat("pt-PT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const upToOneDecimal = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 });
const wholePercent = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 0,
});
const tenthPercent = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dollars = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const smallDollars = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});
const compact = new Intl.NumberFormat("pt-PT", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const num = (value: number) => integer.format(value);

/** An average with one decimal place ("6,2"). */
export const decimal = (value: number) => oneDecimal.format(value);

/** Grams, with one decimal place only when needed ("32 g", "12,5 g"). */
export const grams = (value: number) => `${upToOneDecimal.format(value)} g`;

/** Tokens: exact up to 10 000, then abbreviated ("1,2 mi"). */
export const tokens = (value: number) =>
  value < 10_000 ? integer.format(value) : compact.format(value);

/**
 * Dollars (Anthropic's prices are in USD). Below one cent it uses four decimal places, so a small
 * cost never looks like zero.
 */
export function usd(value: number): string {
  if (value > 0 && value < 0.01) return smallDollars.format(value);
  return dollars.format(value);
}

/**
 * A ratio (0 to 1) as a percentage. Below 10 % it gets one decimal place; a value that would round
 * to zero shows as "<0,1%", so it never looks like zero.
 */
export function pct(ratio: number): string {
  if (ratio <= 0) return wholePercent.format(0);
  if (ratio < 0.0005) return `<${tenthPercent.format(0.001)}`;
  return ratio < 0.1 ? tenthPercent.format(ratio) : wholePercent.format(ratio);
}

const MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

/** A day in UTC, like "13 out" (with the year, when requested). */
export function dayLabel(ms: number, withYear = false): string {
  const date = new Date(ms);
  const label = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()] ?? ""}`;
  return withYear ? `${label} ${date.getUTCFullYear()}` : label;
}

/** The time in UTC, like "09:05". */
export function timeLabel(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

/** A day and time in UTC, like "13 out 2026, 09:05". */
export function dateTimeLabel(ms: number): string {
  return `${dayLabel(ms, true)}, ${timeLabel(ms)}`;
}

/** How long ago, in short words ("há 3 h", "há 2 dias"). */
export function agoLabel(ms: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - ms) / 60_000));
  if (minutes < 60) return minutes <= 1 ? "agora" : `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "há 1 dia" : `há ${num(days)} dias`;
}

/** The day (since 1/1/1970, UTC) of `ms`. */
export const dayOf = (ms: number) => Math.floor(ms / DAY_MS);

/** The day (since 1/1/1970, UTC) of the Monday of `ms`'s week; 1/1/1970 was a Thursday. */
export function weekStartDay(ms: number): number {
  const day = dayOf(ms);
  return day - ((day + 3) % 7);
}

export const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** A count's text with the noun in singular or plural ("1 receita", "3 receitas"). */
export const counted = (count: number, one: string, many: string) =>
  `${num(count)} ${plural(count, one, many)}`;

/** A day in UTC as YYYY-MM-DD text (the format of the operations counters). */
export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The start (00:00 UTC) of a YYYY-MM-DD day, in ms. */
export const isoDayMs = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** A signed change, as a whole percentage ("+12%", "−40%", "0%"). */
export function signedPct(ratio: number): string {
  const rounded = Math.round(ratio * 100);
  if (rounded === 0) return "0%";
  return `${rounded > 0 ? "+" : "−"}${integer.format(Math.abs(rounded))}%`;
}
