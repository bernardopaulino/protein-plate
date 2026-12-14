/**
 * Dashboard periods, picked via links (?dias= and ?semanas=), as in the Rejection Quest back
 * office. Only values from the list are valid: any other text falls back to the default, without an
 * error.
 */

/** Operations days. 90 is what the counters keep (the app's OPS_RETENTION_DAYS). */
export const HEALTH_DAYS = [7, 14, 30, 90] as const;
/** Growth weeks (new accounts and recipes per week). */
export const GROWTH_WEEKS = [12, 26, 52] as const;

export type HealthDays = (typeof HEALTH_DAYS)[number];
export type GrowthWeeks = (typeof GROWTH_WEEKS)[number];

export interface Range {
  days: HealthDays;
  weeks: GrowthWeeks;
}

export const DEFAULT_RANGE: Range = { days: 14, weeks: 12 };

function pick<T extends number>(options: readonly T[], value: string | undefined, fallback: T): T {
  // Exact string comparison: "014", "14.0", " 14" or "14abc" don't match
  return options.find((option) => String(option) === value) ?? fallback;
}

export function parseRange(query: {
  dias?: string | undefined;
  semanas?: string | undefined;
}): Range {
  return {
    days: pick(HEALTH_DAYS, query.dias, DEFAULT_RANGE.days),
    weeks: pick(GROWTH_WEEKS, query.semanas, DEFAULT_RANGE.weeks),
  };
}

/** The dashboard URL with these periods (defaults are omitted). */
export function rangeHref(range: Range): string {
  const params = new URLSearchParams();
  if (range.days !== DEFAULT_RANGE.days) params.set("dias", String(range.days));
  if (range.weeks !== DEFAULT_RANGE.weeks) params.set("semanas", String(range.weeks));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}
