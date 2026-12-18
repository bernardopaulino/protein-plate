import { describe, expect, it } from "vitest";
import { preferencesInputSchema } from "./contracts/profile";
import { DEMO_USER_ID, demoPreferences, isDemoUser } from "./demo";

describe("conta demo", () => {
  it("as preferências da demo passam o schema do formulário e não têm dados de saúde", () => {
    const prefs = demoPreferences(["ovo", "peito-frango", "atum-lata-natural"]);
    expect(preferencesInputSchema.safeParse(prefs).success).toBe(true);
    expect(prefs.weightKg).toBeNull();
    expect(prefs.allergies).toEqual([]);
    expect(prefs.healthConsent).toBe(false);
    expect(prefs.postWorkoutMeal === null || prefs.meals.includes(prefs.postWorkoutMeal)).toBe(
      true,
    );
  });

  it("isDemoUser só reconhece a conta demo", () => {
    expect(isDemoUser(DEMO_USER_ID)).toBe(true);
    expect(isDemoUser("outra")).toBe(false);
  });
});
