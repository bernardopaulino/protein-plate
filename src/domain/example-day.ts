import { defaultPortion, type Food, type Portion } from "./food";
import { MEALS, byMeal, mealTargets, normalizeTraining, sortMeals, type Meal } from "./meals";
import { clamp, portionProtein, roundToHalf, type PlanItem } from "./protein";
import { groupRoom, limitGroup, mainSourceMin } from "./serving-limits";

/** The example day stays between 100% and 110% of the target. */
export const EXAMPLE_DAY_BAND = { min: 1, max: 1.1 } as const;

/** Max portions of each food in the example day (1; 1.5; 2). */
const MAX_COUNT = 2;
const MIN_COUNT = 0.5;
/** How many of the easiest foods enter the "Outras opções" rotation. */
const ROTATION = 3;
const MAX_ITERATIONS = 60;

export interface ExampleDayInput {
  target: number;
  meals: readonly Meal[];
  postWorkoutMeal?: Meal | null;
  /** Pre-workout meal: light and quick, with carbs. */
  preWorkoutMeal?: Meal | null;
  /**
   * Only the foods the person can eat (restrictions already applied). With `preferred`, the ones
   * they chose come first; the others only come in when a meal runs out of options.
   */
  foods: readonly Food[];
  preferred?: ReadonlySet<string>;
  /** 0 = the easiest; "Outras opções" increments the seed (deterministic). */
  seed?: number;
}

type Kind = "source" | "side" | "extra";

interface Entry {
  meal: Meal;
  food: Food;
  portion: Portion;
  count: number;
  kind: Kind;
}

interface Move {
  /** The meal the move touches (to grow first where the most is missing). */
  meal: Meal;
  /** 0 = change an existing portion, 1 = add a food */
  rank: 0 | 1;
  /** 0 = a food chosen by the person (or a portion change), 1 = another */
  pref: 0 | 1;
  /** 1 = in the pre-workout meal (kept light: it only grows if there is no other option) */
  light: 0 | 1;
  /** The food's ease (1 = no preparation); 0 for portion changes */
  ease: number;
  delta: number;
  apply: (entries: Entry[]) => Entry[];
}

const byRank = (a: Food, b: Food) => b.exampleRank - a.exampleRank || a.id.localeCompare(b.id);

const proteinOf = (e: Pick<Entry, "food" | "portion" | "count">) =>
  portionProtein(e.food, e.portion.id, e.count);

/**
 * Most portions of a food in a meal: 2 and, for meat, fish and pulses, what is left of the meal's
 * limit (in half portions; 0 when not even half a portion fits). `morePulses`: see `buildExampleDay`.
 */
function maxCount(
  food: Food,
  portion: Portion,
  others: readonly Entry[] = [],
  morePulses = false,
): number {
  if (morePulses && limitGroup(food) === "pulses") return MAX_COUNT;
  const room = groupRoom(
    food,
    others.map((e) => ({ food: e.food, grams: e.portion.grams * e.count })),
  );
  return Math.min(MAX_COUNT, Math.floor((room / portion.grams) * 2) / 2);
}

const totalOf = (entries: readonly Entry[]) => entries.reduce((s, e) => s + proteinOf(e), 0);

/** The app never proposes ultra-processed foods by itself (whey only if the person chose it). */
const proposable = (f: Food) => f.processing !== "ultra";

function rotate<T>(pool: readonly T[], seed: number): T | undefined {
  if (pool.length === 0) return undefined;
  return pool[seed % Math.min(pool.length, ROTATION)];
}

/** The person's picks, if any are among the candidates; otherwise all of them. */
function preferredFirst(candidates: Food[], preferred: ReadonlySet<string> | undefined): Food[] {
  if (!preferred || preferred.size === 0) return candidates;
  const mine = candidates.filter((f) => preferred.has(f.id));
  return mine.length > 0 ? mine : candidates;
}

/** Filters without emptying: if no candidate passes, all of them stay. */
function narrow(candidates: Food[], keep: (f: Food) => boolean): Food[] {
  const kept = candidates.filter(keep);
  return kept.length > 0 ? kept : candidates;
}

interface Context {
  post: Meal | null;
  pre: Meal | null;
  preferred: ReadonlySet<string> | undefined;
}

function pickProteinSource(
  foods: readonly Food[],
  meal: Meal,
  ctx: Context,
  used: ReadonlySet<string>,
  seed: number,
  need: number,
): Food | undefined {
  let candidates = preferredFirst(
    foods
      .filter((f) => f.role === "protein" && proposable(f) && f.moments.includes(meal))
      .sort(byRank),
    ctx.preferred,
  );
  // Post-workout: quick options (no preparation) first; pre-workout: quick and light
  if (meal === ctx.post) candidates = narrow(candidates, (f) => f.ease === 1);
  if (meal === ctx.pre) candidates = narrow(candidates, (f) => f.ease <= 2 && f.fatPer100g <= 10);
  // A main source that carries the meal in realistic portions (2 eggs aren't a dinner)
  candidates = narrow(candidates, (f) => {
    const portion = defaultPortion(f);
    return portionProtein(f, portion.id, maxCount(f, portion)) >= mainSourceMin(need);
  });
  const unused = candidates.filter((f) => !used.has(f.id));
  return rotate(unused.length > 0 ? unused : candidates, seed);
}

function pickSide(
  foods: readonly Food[],
  meal: Meal,
  ctx: Context,
  used: ReadonlySet<string>,
  seed: number,
): Food | undefined {
  let candidates = preferredFirst(
    foods
      .filter(
        (f) =>
          (f.role === "carb" || f.role === "vegetable") &&
          proposable(f) &&
          f.moments.includes(meal),
      )
      .sort(byRank),
    ctx.preferred,
  );
  // Before a workout, carbs (fruit, bread, oats)
  if (meal === ctx.pre) candidates = narrow(candidates, (f) => f.role === "carb");
  const unused = candidates.filter((f) => !used.has(f.id));
  return rotate(unused.length > 0 ? unused : candidates, seed);
}

function initialEntries(input: {
  target: number;
  meals: readonly Meal[];
  foods: readonly Food[];
  seed: number;
  ctx: Context;
}) {
  const { foods, seed, ctx } = input;
  const meals = sortMeals(input.meals);
  const targets = mealTargets(input.target, meals, ctx.post);
  const usedSources = new Set<string>();
  const usedSides = new Set<string>();
  const entries: Entry[] = [];

  for (const [meal, mealTarget] of targets) {
    const side = pickSide(foods, meal, ctx, usedSides, seed);
    let sideProtein = 0;
    if (side) {
      usedSides.add(side.id);
      const entry: Entry = {
        meal,
        food: side,
        portion: defaultPortion(side),
        count: 1,
        kind: "side",
      };
      sideProtein = proteinOf(entry);
      entries.push(entry);
    }
    const need = Math.max(0, mealTarget - sideProtein);
    const source = pickProteinSource(foods, meal, ctx, usedSources, seed, need);
    if (!source) continue;
    usedSources.add(source.id);
    const portion = defaultPortion(source);
    const perPortion = portionProtein(source, portion.id, 1);
    const count = clamp(roundToHalf(need / perPortion), MIN_COUNT, maxCount(source, portion));
    entries.push({ meal, food: source, portion, count, kind: "source" });
  }
  return entries;
}

function withCount(entries: Entry[], index: number, count: number): Entry[] {
  return entries.map((e, i) => (i === index ? { ...e, count } : e));
}

interface GrowContext extends Pick<Context, "preferred" | "pre"> {
  /** Pulses may go past their limit (only when nothing else is left to add). */
  morePulses?: boolean;
}

function increaseMoves(
  entries: readonly Entry[],
  foods: readonly Food[],
  { preferred, pre, morePulses }: GrowContext,
): Move[] {
  const moves: Move[] = [];
  const light = (meal: Meal): 0 | 1 => (meal === pre ? 1 : 0);
  const others = (meal: Meal, except?: Entry) =>
    entries.filter((e) => e.meal === meal && e !== except);
  entries.forEach((e, i) => {
    const max = maxCount(e.food, e.portion, others(e.meal, e), morePulses);
    if (e.food.role === "protein" && e.count + 0.5 <= max) {
      const step = portionProtein(e.food, e.portion.id, 0.5);
      moves.push({
        meal: e.meal,
        rank: 0,
        pref: 0,
        light: light(e.meal),
        ease: 0,
        delta: step,
        apply: (es) => withCount(es, i, e.count + 0.5),
      });
    }
  });
  const pref = (food: Food): 0 | 1 => (!preferred || preferred.has(food.id) ? 0 : 1);
  const meals = [...new Set(entries.map((e) => e.meal))];
  for (const meal of meals) {
    const present = new Set(entries.filter((e) => e.meal === meal).map((e) => e.food.id));
    for (const food of foods) {
      if (food.role !== "protein" || !proposable(food) || !food.moments.includes(meal)) continue;
      if (present.has(food.id)) continue;
      // One kind of meat or fish, and one of pulses, per meal; the rest comes from other sources
      const group = limitGroup(food);
      const repeats = group && others(meal).some((e) => limitGroup(e.food) === group);
      if (repeats && !(morePulses && group === "pulses")) continue;
      const portion = defaultPortion(food);
      const max = maxCount(food, portion, others(meal), morePulses);
      for (const count of [1, 0.5].filter((c) => c <= max)) {
        const entry: Entry = { meal, food, portion, count, kind: "extra" };
        moves.push({
          meal,
          rank: 1,
          pref: pref(food),
          light: light(meal),
          ease: food.ease,
          delta: proteinOf(entry),
          apply: (es) => [...es, entry],
        });
      }
    }
  }
  return moves;
}

function decreaseMoves(entries: readonly Entry[]): Move[] {
  const moves: Move[] = [];
  entries.forEach((e, i) => {
    if (e.count > MIN_COUNT) {
      const step = portionProtein(e.food, e.portion.id, 0.5);
      moves.push({
        meal: e.meal,
        rank: 0,
        pref: 0,
        light: 0,
        ease: 0,
        delta: -step,
        apply: (es) => withCount(es, i, e.count - 0.5),
      });
    }
  });
  return moves;
}

/**
 * Stable order between moves: first change portions, then add; among new foods, the ones with no
 * preparation first ("the snack with the most protein per portion"); then the biggest step.
 */
const preferBig = (a: Move, b: Move) =>
  a.rank - b.rank || a.pref - b.pref || a.ease - b.ease || Math.abs(b.delta) - Math.abs(a.delta);

function adjust(
  entries: Entry[],
  foods: readonly Food[],
  ctx: GrowContext,
  low: number,
  high: number,
  targets: ReadonlyMap<Meal, number>,
): Entry[] {
  // Meals outside the person's day have no target (and no entries)
  const target = byMeal((meal) => targets.get(meal) ?? 0);
  let current = entries;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const total = totalOf(current);
    // What is missing (positive) or left over (negative) in each meal against its target
    const gap = (meal: Meal) => target[meal] - totalOf(current.filter((e) => e.meal === meal));
    // Stable order: grow first where the most is missing; shrink first where the most is left over
    const byNeed = (a: Move, b: Move) => gap(b.meal) - gap(a.meal);
    const bySurplus = (a: Move, b: Move) => gap(a.meal) - gap(b.meal);
    if (total >= low - 1e-9 && total <= high + 1e-9) return current;
    const inBand = (t: number) => t >= low - 1e-9 && t <= high + 1e-9;

    if (total < low) {
      const ups = increaseMoves(current, foods, ctx).sort(preferBig);
      // First another half portion of what is already on the plate; only then a new food
      // Foods chosen by the person come before the others, even if they fit worse, and the
      // pre-workout meal only grows when no other one can
      const tier = (rank: 0 | 1, pref: 0 | 1, pool: readonly Move[]) => {
        for (const light of [0, 1]) {
          const moves = pool
            .filter((m) => m.rank === rank && m.pref === pref && m.light === light)
            .sort(byNeed);
          const move =
            moves.find((m) => inBand(total + m.delta)) ?? moves.find((m) => total + m.delta < low);
          if (move) return move;
        }
        return undefined;
      };
      // Moves that bring their meal closer to its own target come first: a dinner that is short
      // gets a complement before the snack doubles
      const closer = ups.filter((m) => m.delta < 2 * gap(m.meal));
      const best = (pool: readonly Move[]) =>
        tier(0, 0, pool) ?? tier(1, 0, pool) ?? tier(1, 1, pool);
      const next = best(closer) ?? best(ups);
      if (next) {
        current = next.apply(current);
        continue;
      }
      // Everything overshoots 110%: raise one thing and lower another
      const pair = bestPair(current, total, inBand, ups, (es) => decreaseMoves(es));
      if (pair) return pair;
      const smallest = [...ups].sort((a, b) => a.delta - b.delta)[0];
      if (!smallest) return current;
      current = smallest.apply(current);
    } else {
      const downs = decreaseMoves(current).sort(preferBig).sort(bySurplus);
      // "Above 110%, reduce the biggest step"
      const landing = downs.find((m) => inBand(total + m.delta));
      if (landing) return landing.apply(current);
      const fitting = downs.find((m) => total + m.delta > high);
      if (fitting) {
        current = fitting.apply(current);
        continue;
      }
      const pair = bestPair(current, total, inBand, downs, (es) => increaseMoves(es, foods, ctx));
      // No step lands between 100% and 110%: stay above the target, as close as possible
      return pair ?? current;
    }
  }
  /* v8 ignore next -- safety limit: every iteration brings the total closer to the band */
  return current;
}

function bestPair(
  entries: Entry[],
  total: number,
  inBand: (t: number) => boolean,
  first: readonly Move[],
  second: (es: Entry[]) => Move[],
): Entry[] | undefined {
  for (const a of first) {
    const after = a.apply(entries);
    const b = second(after)
      .sort(preferBig)
      .find((m) => inBand(total + a.delta + m.delta));
    if (b) return b.apply(after);
  }
  return undefined;
}

/**
 * Deterministic example day: in each meal, the easiest protein source for that moment and a side;
 * the source is adjusted in half portions up to the meal's target; below the target it adds
 * protein, above 110% it reduces the biggest step. Meat and fish stay within a realistic amount per
 * meal (`serving-limits`): past that, the meal grows with other sources. So do pulses, unless there
 * is nothing else the person can eat (vegan without soy): the day still has to reach the target.
 */
export function buildExampleDay(input: ExampleDayInput): PlanItem[] {
  const seed = Math.max(0, Math.floor(input.seed ?? 0));
  const meals = sortMeals(input.meals);
  const { preWorkoutMeal: pre, postWorkoutMeal: post } = normalizeTraining(
    meals,
    input.preWorkoutMeal,
    input.postWorkoutMeal,
  );
  const ctx: Context = { pre, post, preferred: input.preferred };
  const initial = initialEntries({ target: input.target, meals, foods: input.foods, seed, ctx });
  const low = input.target * EXAMPLE_DAY_BAND.min;
  const high = input.target * EXAMPLE_DAY_BAND.max;
  const targets = mealTargets(input.target, meals, post);
  const realistic = adjust(initial, input.foods, ctx, low, high, targets);
  const adjusted =
    totalOf(realistic) < low - 1e-9
      ? adjust(realistic, input.foods, { ...ctx, morePulses: true }, low, high, targets)
      : realistic;

  const kindOrder: Record<Kind, number> = { source: 0, extra: 1, side: 2 };
  return adjusted
    .map((e, index) => ({ e, index }))
    .sort(
      (a, b) =>
        MEALS.indexOf(a.e.meal) - MEALS.indexOf(b.e.meal) ||
        kindOrder[a.e.kind] - kindOrder[b.e.kind] ||
        a.index - b.index,
    )
    .map(({ e }) => ({
      id: `ex-${e.meal}-${e.food.id}`,
      meal: e.meal,
      foodId: e.food.id,
      portionId: e.portion.id,
      count: e.count,
    }));
}
