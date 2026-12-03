/** Grams of protein per kg of body weight, by intensity. */
export const INTENSITIES = {
  base: 1.6,
  moderada: 1.8,
  alta: 2.0,
  maxima: 2.2,
} as const;

export type Intensity = keyof typeof INTENSITIES;
export const INTENSITY_KEYS = [
  "base",
  "moderada",
  "alta",
  "maxima",
] as const satisfies readonly Intensity[];
export const DEFAULT_INTENSITY: Intensity = "alta";

/** Weight accepted without asking for confirmation (kg). */
export const WEIGHT_LIMITS = { min: 35, max: 250 } as const;
/** Hard limits of the weight field (outside them, the value is a mistake). */
export const WEIGHT_HARD_LIMITS = { min: 20, max: 400 } as const;
/** Optional manual target (g). */
export const MANUAL_TARGET_LIMITS = { min: 40, max: 300 } as const;

export function roundToMultipleOf5(value: number): number {
  return Math.round(value / 5) * 5;
}

/** target = round to a multiple of 5 (weight_kg × intensity). */
export function dailyTarget(weightKg: number, intensity: Intensity): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    throw new RangeError("O peso tem de ser um número positivo");
  }
  return roundToMultipleOf5(weightKg * INTENSITIES[intensity]);
}

/** Outside 35–250 kg the app asks for confirmation before computing. */
export function weightNeedsConfirmation(weightKg: number): boolean {
  return weightKg < WEIGHT_LIMITS.min || weightKg > WEIGHT_LIMITS.max;
}

export function isPlausibleWeight(weightKg: number): boolean {
  return (
    Number.isFinite(weightKg) &&
    weightKg >= WEIGHT_HARD_LIMITS.min &&
    weightKg <= WEIGHT_HARD_LIMITS.max
  );
}

export function isValidManualTarget(grams: number): boolean {
  return (
    Number.isInteger(grams) &&
    grams >= MANUAL_TARGET_LIMITS.min &&
    grams <= MANUAL_TARGET_LIMITS.max
  );
}
