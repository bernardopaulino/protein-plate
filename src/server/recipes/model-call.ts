import { Output, generateText, type LanguageModel } from "ai";
import type { FoodIndex } from "@/domain/food";
import { fitProtein } from "@/domain/recipe-fit";
import { AI_DEADLINE_MS, AI_EFFORT, AI_MIN_RETRY_MS, AI_THINKING } from "../ai/model";
import { buildRecipePrompt, type RecipePromptInput } from "../ai/prompts/recipe.v5";
import { errorName, type Log } from "../log";
import {
  mergeDuplicateIngredients,
  recipeOutputSchema,
  recipeProblem,
  type RecipeOutput,
} from "./recipe-rules";

export interface RecipeModelResult {
  /** The validated recipe, or null if no attempt passed. */
  output: RecipeOutput | null;
  /** The last attempt's problem (null when there is a recipe). */
  problem: string | null;
  /** The problems of every attempt, in order (for the evals). */
  problems: string[];
  attempts: number;
  /** The second attempt didn't start because the deadline was too close. */
  retrySkipped: boolean;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

/**
 * The model call, shared by the server and `eval:recipes` (the evals measure exactly what runs in
 * production):
 * - fixed schema (the grammar is cached on the API side), low effort and no thinking;
 * - duplicates are merged in the app and the protein sources are adjusted so protein per serving
 *   hits the target (the meal target or the chosen one); any other problem leads to 1 retry with
 *   the error described;
 * - total deadline of `AI_DEADLINE_MS` for both attempts: the second only starts if at least
 *   `AI_MIN_RETRY_MS` is left, and each one's timeout is the time remaining.
 */
export async function callRecipeModel(params: {
  model: LanguageModel;
  prompt: Omit<RecipePromptInput, "previousError">;
  foods: FoodIndex;
  now?: () => number;
  log?: Log;
}): Promise<RecipeModelResult> {
  const now = params.now ?? Date.now;
  const log = params.log ?? (() => {});
  const { request, context, chosen, pantry } = params.prompt;
  const check = {
    allowedIds: new Set([...chosen, ...pantry].map((f) => f.id)),
    maxMinutes: request.maxMinutes,
    proteinIds: chosen.filter((f) => f.role === "protein").map((f) => f.id),
    servings: request.servings,
    foods: params.foods,
    requiredProteinG: context.customTarget ? Math.round(context.mealTargetG) : undefined,
  };

  const started = now();
  let output: RecipeOutput | null = null;
  let problem: string | null = null;
  const problems: string[] = [];
  let attempts = 0;
  let retrySkipped = false;
  let inputTokens = 0;
  let outputTokens = 0;
  for (let attempt = 1; attempt <= 2 && !output; attempt++) {
    const remaining = AI_DEADLINE_MS - (now() - started);
    if (attempt > 1 && remaining < AI_MIN_RETRY_MS) {
      log({ msg: "recipe_retry_skipped", remainingMs: remaining });
      retrySkipped = true;
      break;
    }
    attempts = attempt;
    const { system, prompt } = buildRecipePrompt({
      ...params.prompt,
      previousError: problem ?? undefined,
    });
    try {
      const result = await generateText({
        model: params.model,
        system,
        prompt,
        output: Output.object({ schema: recipeOutputSchema }),
        providerOptions: { anthropic: { effort: AI_EFFORT, thinking: AI_THINKING } },
        maxRetries: 0,
        timeout: remaining,
      });
      inputTokens += result.usage.inputTokens ?? 0;
      outputTokens += result.usage.outputTokens ?? 0;
      const merged = mergeDuplicateIngredients(result.output);
      const fitted = fitProtein(
        merged.ingredients,
        request.servings,
        context.mealTargetG,
        params.foods,
      );
      const candidate: RecipeOutput = { ...merged, ingredients: fitted.ingredients };
      if (fitted.adjusted) log({ msg: "recipe_protein_fitted", attempt });
      problem = recipeProblem(candidate, check);
      if (!problem) output = candidate;
    } catch (err) {
      problem = "a resposta não seguiu o formato pedido";
      log({ level: "warn", msg: "recipe_attempt_error", attempt, name: errorName(err) });
    }
    if (problem) problems.push(problem);
    log({ msg: "recipe_attempt", attempt, valid: output !== null, problem });
  }
  return {
    output,
    problem: output ? null : problem,
    problems,
    attempts,
    retrySkipped,
    inputTokens,
    outputTokens,
    latencyMs: now() - started,
  };
}
