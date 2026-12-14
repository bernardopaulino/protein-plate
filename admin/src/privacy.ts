import { dateTimeLabel, num } from "./format";

/**
 * The back office privacy rules (docs/backoffice.md):
 *
 * - Health data (weight and allergies, stored only with explicit consent under GDPR art. 9)
 *   never shows per person. No detail page query requests the `weight_kg` or `allergies` columns
 *   (the tests check it in the HTML): the detail page only says whether health data is stored
 *   and since when there's consent.
 * - Training intensity doesn't show on the detail page either: with the goal in grams, it would
 *   give away the weight (the goal is weight times 1.6 to 2.2 g per kg, depending on intensity).
 * - Allergies only show on the dashboard, as counts of people per allergen, and only from
 *   MIN_GROUP people up; below that (zero included) it shows "<5".
 * - Sessions don't store the IP or user agent, and the detail page doesn't request them.
 */

/** Below this, a count of people with a piece of health data shows as "<5". */
export const MIN_GROUP = 5;

/** A health-data count: exact from MIN_GROUP up, "<5" below (zero too). */
export function healthCount(count: number): string {
  return count >= MIN_GROUP ? num(count) : `<${MIN_GROUP}`;
}

/** The detail page's health-data line: only whether any exists and since when, never which. */
export function healthLine(healthConsentAt: number | null): string {
  return healthConsentAt === null
    ? "Sem dados de saúde"
    : `Dados de saúde guardados com consentimento em ${dateTimeLabel(healthConsentAt)} UTC`;
}
