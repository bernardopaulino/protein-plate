import type { OpsCounts } from "./ops-metrics";

/** Above this share of recipes requested from the model, failures need attention. */
export const FAILED_LIMIT = 0.05;
/** Above this share of new recipes, slow ones need attention. */
export const SLOW_LIMIT = 0.1;
/**
 * Shares are only judged from this many recipes up: with 3 requests, one failure is 33% and says
 * nothing (the backoffice still shows it; an alert would only be noise).
 */
export const ALERT_MIN_SAMPLE = 10;

export const OPS_ALERTS = [
  "server_errors",
  "recipes_failing",
  "recipes_slow",
  "global_limit",
] as const;
export type OpsAlert = (typeof OPS_ALERTS)[number];

const sum = (days: readonly OpsCounts[], value: (c: OpsCounts) => number) =>
  days.reduce((total, c) => total + value(c), 0);

/**
 * What needs attention in the last day or two of counters ("since yesterday", in UTC: the same
 * window as the backoffice): any server error, failures or slow recipes above their share (with
 * enough recipes to judge), or the global AI limit reached.
 */
export function opsAlerts(days: readonly OpsCounts[]): OpsAlert[] {
  const server = sum(
    days,
    (c) => (c["recipes.5xx"] ?? 0) + (c["auth.5xx"] ?? 0) + (c["actions.error"] ?? 0),
  );
  const fresh = sum(days, (c) => c["recipes.ok.new"] ?? 0);
  const failed = sum(days, (c) => c["recipes.error.generation_failed"] ?? 0);
  const slow = sum(days, (c) => c["recipes.slow"] ?? 0);
  const limit = sum(days, (c) => c["recipes.error.service_unavailable"] ?? 0);
  const asked = fresh + failed;

  const alerts: OpsAlert[] = [];
  if (server > 0) alerts.push("server_errors");
  if (asked >= ALERT_MIN_SAMPLE && failed / asked > FAILED_LIMIT) alerts.push("recipes_failing");
  if (fresh >= ALERT_MIN_SAMPLE && slow / fresh > SLOW_LIMIT) alerts.push("recipes_slow");
  if (limit > 0) alerts.push("global_limit");
  return alerts;
}
