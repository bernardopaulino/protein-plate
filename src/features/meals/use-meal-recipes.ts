"use client";

import { useLocale } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import type { MealRecipe } from "@/domain/contracts/recipe";
import {
  recipeDayJobSchema,
  recipeDayResponseSchema,
  recipeResponseSchema,
} from "@/domain/contracts/recipe-response";
import { MEALS, type Meal } from "@/domain/meals";
import type { RecipeErrorCode } from "@/domain/recipe-options";
import { useRouter } from "@/i18n/navigation";
import { removeMealRecipesAction } from "@/server/actions/recipes";
import {
  nextVariant,
  recipeDayRequestBody,
  recipeRequestBody,
  type CookingProfile,
  type RecipeOptions,
} from "./recipe-request";
import type { SaveStatus } from "./use-day";

export type MealRecipes = Partial<Record<Meal, MealRecipe>>;

/** A whole-day request whose recipes are still being made, meal by meal. */
export interface DayJob {
  id: string;
  meals: Meal[];
}

/** Why a meal has no new recipe, or why "Voltar aos alimentos" didn't work. */
export type MealProblem = RecipeErrorCode | "not_changed";

export interface DayProblem {
  code: RecipeErrorCode;
  /** With quota_exceeded: how many new recipes can still be made today. */
  remaining?: number;
  /** The meals left without a recipe (the others got theirs). */
  meals: Meal[];
}

const POLL_MS = 1500;

const post = async (path: string, body: unknown): Promise<unknown> => {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
};

const keyOf = (meal: Meal, recipe: MealRecipe) => `${meal}:${recipe.id}`;

function without<T>(set: ReadonlySet<T>, gone: readonly T[]): ReadonlySet<T> {
  return new Set([...set].filter((value) => !gone.includes(value)));
}

/**
 * The recipes of the meals: making one, making the day's and going back to the foods. The server
 * links each recipe to its meal, so what is on screen always comes from it (`stored`, refreshed
 * after each change); a meal stops being busy in the same render that brings its recipe.
 */
export function useMealRecipes({
  stored,
  job,
  cooking,
  flush,
}: {
  stored: MealRecipes;
  /** Still going when the page loaded (a reload, or back from a recipe). */
  job: DayJob | null;
  cooking: CookingProfile;
  /** Saves the pending changes: the recipe is made with the foods the server has. */
  flush: () => Promise<SaveStatus>;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  /** Taken off a meal here, until the server's answer brings the meal without it. */
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  /** The meals with a request of their own, and the ones the whole-day request still owes. */
  const [asked, setAsked] = useState<ReadonlySet<Meal>>(new Set());
  const [owed, setOwed] = useState<ReadonlySet<Meal>>(new Set(job?.meals));
  const [jobId, setJobId] = useState(job?.id ?? null);
  const [problems, setProblems] = useState<Partial<Record<Meal, MealProblem>>>({});
  const [dayProblem, setDayProblem] = useState<DayProblem | null>(null);
  /** The recipes that just arrived (announced, and where the focus goes). */
  const [arrived, setArrived] = useState<readonly Meal[]>([]);

  const recipes: MealRecipes = {};
  for (const meal of MEALS) {
    const recipe = stored[meal];
    if (recipe && !removed.has(keyOf(meal, recipe))) recipes[meal] = recipe;
  }
  const busy: ReadonlySet<Meal> = new Set([...asked, ...owed]);

  const signIn = () => router.push("/entrar?next=/refeicoes");
  const setProblem = (meal: Meal, problem: MealProblem | undefined) =>
    setProblems((all) => ({ ...all, [meal]: problem }));

  /** One recipe for a meal, with its foods; with a recipe already there, another one. */
  const generate = async (meal: Meal, options: RecipeOptions, foodIds: string[]) => {
    if (busy.has(meal)) return;
    setAsked((all) => new Set([...all, meal]));
    setProblem(meal, undefined);
    setArrived([]);
    const request = async () => {
      // Refused or changed elsewhere: the save status already says it
      if ((await flush()) !== "saved") return "stopped" as const;
      const variant = nextVariant(recipes[meal]);
      const body = recipeResponseSchema.parse(
        await post(
          "/api/v1/recipes",
          recipeRequestBody({ meal, foodIds, variant, options, profile: cooking, locale }),
        ),
      );
      return body.ok ? ("made" as const) : body.code;
    };
    // An unexpected body (a proxy error page, an older deploy) counts as a failed recipe
    const result = await request().catch((): RecipeErrorCode => "generation_failed");
    if (result === "unauthorized") return signIn();
    startTransition(() => {
      if (result === "made") {
        router.refresh();
        setArrived([meal]);
      } else if (result !== "stopped") {
        setProblem(meal, result);
      }
      setAsked((all) => without(all, [meal]));
    });
  };

  /** One recipe for each of these meals, in a single request that goes on after the answer. */
  const generateDay = async (meals: Meal[]) => {
    if (owed.size > 0) return;
    setOwed(new Set(meals));
    setDayProblem(null);
    setArrived([]);
    const request = async () => {
      if ((await flush()) !== "saved") return null;
      return recipeDayResponseSchema.parse(
        await post("/api/v1/recipes/day", recipeDayRequestBody(meals, cooking, locale)),
      );
    };
    const body = await request().catch(() => ({ ok: false, code: "generation_failed" }) as const);
    if (body?.ok) return setJobId(body.jobId);
    if (body?.code === "unauthorized") return signIn();
    setOwed(new Set());
    if (body) setDayProblem({ ...body, meals });
  };

  // Follows the whole-day request: each recipe shows as soon as it is ready. The server marks a
  // meal that takes too long as failed, so this always ends.
  useEffect(() => {
    if (!jobId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left: number | null = null;
    const tick = async () => {
      // A failed poll (offline, a deploy in between): try again on the next tick
      const body = await fetch(`/api/v1/recipes/day/${jobId}`, { cache: "no-store" })
        .then(async (response) => recipeDayJobSchema.parse(await response.json()))
        .catch(() => null);
      if (!alive) return;
      if (body && !body.ok) {
        setOwed(new Set());
        setJobId(null);
        return;
      }
      const pending = body?.meals.filter((m) => m.status === "pending").map((m) => m.meal);
      if (body && pending && pending.length !== left) {
        left = pending.length;
        const failed = body.meals.flatMap((m) => (m.status === "failed" ? [m] : []));
        startTransition(() => {
          router.refresh();
          setOwed(new Set(pending));
          if (pending.length > 0) return;
          setJobId(null);
          setArrived(body.meals.flatMap((m) => (m.status === "ok" ? [m.meal] : [])));
          if (failed[0]) setDayProblem({ code: failed[0].code, meals: failed.map((m) => m.meal) });
        });
      }
      if (left !== 0) timer = setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [jobId, router]);

  /** "Voltar aos alimentos": shows at once; if the server can't, the recipe comes back. */
  const remove = async (meals: readonly Meal[]) => {
    const gone = meals.flatMap((meal) => {
      const recipe = recipes[meal];
      return recipe ? [{ meal, key: keyOf(meal, recipe) }] : [];
    });
    if (gone.length === 0) return;
    setRemoved((all) => new Set([...all, ...gone.map((g) => g.key)]));
    for (const { meal } of gone) setProblem(meal, undefined);
    const result = await removeMealRecipesAction({ meals: gone.map((g) => g.meal) }).catch(
      () => null,
    );
    startTransition(() => {
      if (result?.ok) router.refresh();
      else for (const { meal } of gone) setProblem(meal, "not_changed");
      const keys = gone.map((g) => g.key);
      setRemoved((all) => without(all, keys));
    });
  };

  return {
    recipes,
    busy,
    /** The whole-day request is going on. */
    dayBusy: owed.size > 0,
    problems,
    dayProblem,
    arrived,
    generate,
    generateDay,
    remove,
  };
}
