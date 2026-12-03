/**
 * Model prices, in dollars per million tokens (the only place they live). The dashboard cost is an
 * estimate: tokens stored on each new recipe times these prices. A model without a price here (the
 * "mock" used locally and in tests, or a new model) is left out of the cost, and the dashboard says
 * so.
 */
export const AI_PRICES_USD_PER_MTOK: Readonly<Record<string, { input: number; output: number }>> = {
  // Claude Haiku 5.5 (the app's AI_MODEL): $0.10 per 1M input and $0.50 per 1M output
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

/** The estimated cost, or null if the model has no price. */
export function estimatedCost(model: string, input: number, output: number): number | null {
  const price = Object.hasOwn(AI_PRICES_USD_PER_MTOK, model)
    ? AI_PRICES_USD_PER_MTOK[model]
    : undefined;
  if (!price) return null;
  return (input * price.input + output * price.output) / 1_000_000;
}
