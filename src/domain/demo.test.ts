import { describe, expect, it } from "vitest";
import { preferencesInputSchema } from "./contracts/profile";
import { LEGACY_DEMO_USER_ID, demoIdentity, demoPreferences, isDemoUser } from "./demo";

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

  it("isDemoUser reconhece as contas demo e a partilhada antiga, nunca um id do Better Auth", () => {
    const { id, email } = demoIdentity("abc123");
    expect(id).toBe("demo-abc123");
    expect(email).toBe("demo-abc123@demo.invalid");
    expect(isDemoUser(id)).toBe(true);
    expect(isDemoUser(LEGACY_DEMO_USER_ID)).toBe(true);
    // Better Auth ids are alphanumeric (no hyphen): none can start with "demo-"
    expect(isDemoUser("demoXk2Qp9Lr7Ts1Vw3Yz5Ab8Cd0Ef4Gh6")).toBe(false);
    expect(isDemoUser("outra")).toBe(false);
  });
});
