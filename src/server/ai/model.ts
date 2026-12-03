import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import type { AppEnv } from "@/lib/env";

/**
 * Total deadline for a new recipe, across both attempts. The MVP criterion is a response in under
 * 15 s; the rest is left for the cache, D1 and the network.
 */
export const AI_DEADLINE_MS = 14_000;

/** The second attempt only starts if at least this much of the deadline is left. */
export const AI_MIN_RETRY_MS = 5_000;

/**
 * How much the model thinks before answering. Haiku 5.5 thinks by default (effort `medium`); a JSON
 * recipe with explicit rules gains nothing from it. Measured with `eval:recipes` (20 cases,
 * 4/11/2026): default p50 8.0 s / p95 12.5 s; effort low p50 6.0 s / p95 8.6 s (~1150 output
 * tokens); no thinking p50 3.1 s / p95 5.6–6.7 s (~410 tokens), with 20/20 valid and protein
 * equally close to the target. Disabled thinking is only accepted with effort `high` or lower.
 */
export const AI_EFFORT = "low";
export const AI_THINKING = { type: "disabled" } as const;

/** Mock model (AI_MODE=mock): answers with whatever text `respond` returns for the prompt. */
export function mockModel(respond: (prompt: string) => string, modelId = "mock"): LanguageModel {
  return new MockLanguageModelV3({
    modelId,
    doGenerate: async (options) => {
      const prompt = JSON.stringify(options.prompt);
      const text = respond(prompt);
      return {
        content: [{ type: "text", text }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: {
            total: Math.ceil(prompt.length / 4),
            noCache: undefined,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: {
            total: Math.ceil(text.length / 4),
            text: undefined,
            reasoning: undefined,
          },
        },
        warnings: [],
      };
    },
  });
}

/** The real model (AI_MODE=live) or a mock one (local, tests and staging without a key). */
export function languageModel(env: AppEnv, mock: () => LanguageModel): LanguageModel {
  if (env.AI_MODE === "mock") return mock();
  const anthropic = createAnthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return anthropic(env.AI_MODEL);
}
