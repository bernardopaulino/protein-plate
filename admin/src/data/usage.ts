import type { AdminDb } from "./db";
import { REAL_USERS, isRealUserSql } from "./real-users";
import { DAY_MS, dayOf, weekStartDay } from "../format";
import { lastDays, lastWeeks } from "./metrics";

/**
 * App usage, from what the database already holds, with no new tracking (as in the Rejection Quest
 * back office). An "active day" is a day (UTC) on which the person did something that lands in the
 * database: signed in or used the app with a session (the session renews once per day of use),
 * requested or saved a recipe, added one to the day, changed the day or the preferences. The day
 * only keeps the latest change, so older activity is counted mostly through sessions and recipes.
 * Counts only: no row for a person ever leaves here.
 */

/** How many days the active-people series shows (today included). */
export const ACTIVE_DAYS = 30;
/** Accounts created in the last COHORT_WEEKS weeks, tracked week by week. */
export const COHORT_WEEKS = 8;
/** The funnel only counts accounts at least 14 days old: week 2 is over for all of them. */
export const FUNNEL_MIN_AGE_DAYS = 14;

/**
 * Everything that counts as activity: the account and the moment (epoch ms). A single SELECT, no
 * CTE (the back office D1 only accepts SELECT, db.ts), and at most 5 parts in the UNION (the D1
 * limit). Sessions give the sign-in day (created_at) and the last day of use (updated_at, renewed
 * once a day); the day also changes when the person adds a recipe to the day or saves the
 * preferences.
 */
export const ACTIVITY = `(
  select user_id, at from (
    select user_id, created_at as at from session
    union all select user_id, updated_at from session
    union all select user_id, created_at from user_recipes
    union all select user_id, saved_at from saved_recipes
    union all select user_id, updated_at from day_plans
  ) where ${isRealUserSql("user_id")}
)`;

export interface ActiveMetrics {
  /** The days (since 1/1/1970, UTC), oldest to today. */
  days: number[];
  /** Active people on each day. */
  perDay: number[];
  /** Average over the last 7 full days (excluding today). */
  dailyAverage: number;
  /** Distinct people in the last 7 and 30 days (today included). */
  weekly: number;
  monthly: number;
}

export async function activeMetrics(db: AdminDb, now: number): Promise<ActiveMetrics> {
  const days = lastDays(now, ACTIVE_DAYS);
  const since = (days[0] ?? dayOf(now)) * DAY_MS;
  const weekSince = (dayOf(now) - 6) * DAY_MS;
  const [perDayRows, windows] = await Promise.all([
    db.all<{ d: number; n: number }>(
      `select at / 86400000 as d, count(distinct user_id) as n from ${ACTIVITY}
      where at >= ? group by 1`,
      since,
    ),
    db.first<{ weekly: number; monthly: number }>(
      `select count(distinct case when at >= ? then user_id end) as weekly,
        count(distinct user_id) as monthly
      from ${ACTIVITY} where at >= ?`,
      weekSince,
      since,
    ),
  ]);
  const byDay = new Map(perDayRows.map((r) => [Number(r.d), Number(r.n)]));
  const perDay = days.map((day) => byDay.get(day) ?? 0);
  // The 7 days before today (today is still in progress)
  const complete = perDay.slice(-8, -1);
  return {
    days,
    perDay,
    dailyAverage: complete.reduce((a, b) => a + b, 0) / Math.max(complete.length, 1),
    weekly: Number(windows?.weekly ?? 0),
    monthly: Number(windows?.monthly ?? 0),
  };
}

export interface Cohort {
  /** The Monday (day since 1970, UTC) of the week the accounts were created. */
  week: number;
  size: number;
  /**
   * Per week since sign-up (0 = each person's first 7 days): how many came back that week; null
   * while the week isn't over yet for every account in the cohort.
   */
  retained: (number | null)[];
}

export async function cohortMetrics(db: AdminDb, now: number): Promise<Cohort[]> {
  const weeks = lastWeeks(now, COHORT_WEEKS);
  const firstWeek = weeks[0] ?? weekStartDay(now);
  const since = firstWeek * DAY_MS;
  const [accounts, activity] = await Promise.all([
    db.all<{ id: string; created_at: number }>(
      `select id, created_at from ${REAL_USERS} where created_at >= ?`,
      since,
    ),
    db.all<{ user_id: string; d: number }>(
      `select a.user_id as user_id, a.at / 86400000 as d
      from ${ACTIVITY} a join ${REAL_USERS} u on u.id = a.user_id
      where u.created_at >= ? group by 1, 2`,
      since,
    ),
  ]);
  const daysByUser = new Map<string, number[]>();
  for (const r of activity) {
    const list = daysByUser.get(r.user_id) ?? [];
    list.push(Number(r.d));
    daysByUser.set(r.user_id, list);
  }
  const today = dayOf(now);
  return weeks.map((week) => {
    const members = accounts.filter((a) => weekStartDay(Number(a.created_at)) === week);
    const retained = Array.from({ length: COHORT_WEEKS }, (_, k) => {
      // The cohort's last account (created on a Sunday) finishes week k on day week + 6 + 7k + 6
      if (today < week + 7 * k + 13) return null;
      return members.filter((member) => {
        const start = dayOf(Number(member.created_at));
        return (daysByUser.get(member.id) ?? []).some((day) => Math.floor((day - start) / 7) === k);
      }).length;
    });
    return { week, size: members.length, retained };
  });
}

export interface FunnelMetrics {
  /** Accounts at least FUNNEL_MIN_AGE_DAYS days old (the ones in the funnel). */
  eligible: number;
  onboarded: number;
  /** Requested at least one recipe (new or cached). */
  firstRecipe: number;
  /** Saved a recipe or added one to the day. */
  keptRecipe: number;
  /** Came back in the 2nd week after sign-up (days 7 to 13). */
  returned: number;
  /** The most recent accounts, not yet included. */
  recent: number;
}

export async function funnelMetrics(db: AdminDb, now: number): Promise<FunnelMetrics> {
  const cutoff = now - FUNNEL_MIN_AGE_DAYS * DAY_MS;
  const row = await db.first<{
    eligible: number;
    onboarded: number;
    first_recipe: number;
    kept_recipe: number;
    returned: number;
    recent: number;
  }>(
    `select
      coalesce(sum(case when u.created_at <= ? then 1 else 0 end), 0) as eligible,
      coalesce(sum(case when u.created_at <= ? and p.onboarded_at is not null then 1 else 0 end), 0)
        as onboarded,
      coalesce(sum(case when u.created_at <= ? and exists (
        select 1 from user_recipes r where r.user_id = u.id
      ) then 1 else 0 end), 0) as first_recipe,
      coalesce(sum(case when u.created_at <= ? and (
        exists (select 1 from saved_recipes s where s.user_id = u.id)
        or exists (select 1 from meal_recipes m where m.user_id = u.id)
      ) then 1 else 0 end), 0) as kept_recipe,
      coalesce(sum(case when u.created_at <= ? and exists (
        select 1 from ${ACTIVITY} a
        where a.user_id = u.id and a.at >= u.created_at + 7 * 86400000
          and a.at < u.created_at + 14 * 86400000
      ) then 1 else 0 end), 0) as returned,
      coalesce(sum(case when u.created_at > ? then 1 else 0 end), 0) as recent
    from ${REAL_USERS} u
    left join profiles p on p.user_id = u.id`,
    cutoff,
    cutoff,
    cutoff,
    cutoff,
    cutoff,
    cutoff,
  );
  return {
    eligible: Number(row?.eligible ?? 0),
    onboarded: Number(row?.onboarded ?? 0),
    firstRecipe: Number(row?.first_recipe ?? 0),
    keptRecipe: Number(row?.kept_recipe ?? 0),
    returned: Number(row?.returned ?? 0),
    recent: Number(row?.recent ?? 0),
  };
}
