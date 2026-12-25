import { describe, expect, it } from "vitest";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { preferencesInputSchema, type ClientProfile } from "@/domain/contracts/profile";
import { ALLERGENS } from "@/domain/food";
import { MIN_LIKED_PROTEINS, allowedFoods, isAllowed, proteinCount } from "@/domain/preferences";
import { PREFERENCES, isComplete, type Draft, type Preference } from "./draft";
import { draftToEdit, inputFor, likedAfterRestrictions } from "./preferences";

const eatable = (r: Pick<ClientProfile, "diet" | "allergies">) =>
  allowedFoods(CATALOG, r)
    .filter((f) => f.role !== "pantry")
    .map((f) => f.id);

const stored = (patch: Partial<ClientProfile> = {}): ClientProfile => ({
  dailyTargetG: 140,
  intensity: "alta",
  weightKg: 70,
  manualTarget: false,
  meals: ["pequeno-almoco", "almoco", "jantar"],
  preWorkoutMeal: null,
  postWorkoutMeal: "jantar",
  diet: "omnivore",
  allergies: ["peanut"],
  likedFoods: ["peito-frango", "ovo", "salmao", "arroz-branco"],
  equipment: ["stove", "oven"],
  cookMinutes: 30,
  onboarded: true,
  healthConsent: true,
  ...patch,
});

/** Opens one line, changes it and builds the request. */
const save = (part: Preference, profile: ClientProfile, patch: Partial<Draft> = {}) =>
  inputFor(part, { ...draftToEdit(part, profile), ...patch }, profile, FOOD_INDEX);

const unchanged = {
  weightKg: 70,
  intensity: "alta",
  manualTargetG: null,
  meals: ["pequeno-almoco", "almoco", "jantar"],
  preWorkoutMeal: null,
  postWorkoutMeal: "jantar",
  diet: "omnivore",
  allergies: ["peanut"],
  likedFoods: ["peito-frango", "ovo", "salmao", "arroz-branco"],
  equipment: ["stove", "oven"],
  cookMinutes: 30,
  healthConsent: true,
};

describe("gravar uma linha das preferências", () => {
  it("abrir e guardar sem mexer não muda nada, em nenhuma linha", () => {
    for (const part of PREFERENCES) {
      const input = save(part, stored());
      expect(input, part).toEqual(unchanged);
      expect(preferencesInputSchema.safeParse(input).success, part).toBe(true);
    }
  });

  it("cada linha só muda o que é seu", () => {
    const everythingElse: Partial<Draft> = {
      intensity: "base",
      meals: ["almoco", "jantar"],
      diet: "vegan",
      likedFoods: ["tofu-firme", "lentilhas-castanhas", "grao-bico"],
      equipment: ["microwave"],
      cookMinutes: 10,
    };
    expect(save("goal", stored(), everythingElse)).toEqual({ ...unchanged, intensity: "base" });
    expect(save("meals", stored(), everythingElse)).toEqual({
      ...unchanged,
      meals: ["almoco", "jantar"],
    });
    expect(save("kitchen", stored(), everythingElse)).toEqual({
      ...unchanged,
      equipment: ["microwave"],
      cookMinutes: 10,
    });
  });
});

describe("dados de saúde, editados à parte", () => {
  it("tirar o peso não mexe nas alergias, e a meta fica", () => {
    const input = save("goal", stored(), { healthConsent: false });
    expect(input).toEqual({ ...unchanged, weightKg: null, manualTargetG: 140 });
    expect(preferencesInputSchema.safeParse(input).success).toBe(true);
  });

  it("tirar as alergias não mexe no peso", () => {
    const input = save("restrictions", stored(), { allergies: [], healthConsent: false });
    expect(input).toEqual({ ...unchanged, allergies: [] });
  });

  it("o que ainda não está guardado volta a pedir consentimento", () => {
    const onlyAllergies = stored({ weightKg: null, manualTarget: true });
    expect(draftToEdit("goal", onlyAllergies).healthConsent).toBe(false);
    // Typed, but not ticked: only the goal is saved
    const typed = save("goal", onlyAllergies, { manual: false, weightText: "80" });
    expect(typed.weightKg).toBeNull();
    expect(typed.manualTargetG).toBe(160);

    const onlyWeight = stored({ allergies: [] });
    const edit = draftToEdit("restrictions", onlyWeight);
    expect(edit.healthConsent).toBe(false);
    expect(isComplete("restrictions", edit, FOOD_INDEX)).toBe(true);
    expect(isComplete("restrictions", { ...edit, allergies: ["milk"] }, FOOD_INDEX)).toBe(false);
    // Changing only the diet keeps the weight
    expect(save("restrictions", onlyWeight, { diet: "pescatarian" }).weightKg).toBe(70);
  });

  it("sem peso nem alergias, não fica consentimento", () => {
    const none = stored({ weightKg: null, manualTarget: true, allergies: [] });
    expect(save("kitchen", none).healthConsent).toBe(false);
  });
});

describe("alimentos de que gosta quando a alimentação muda", () => {
  const change = (profile: ClientProfile, patch: Partial<Draft>) =>
    likedAfterRestrictions(
      { ...draftToEdit("restrictions", profile), ...patch },
      profile,
      FOOD_INDEX,
    );

  it("quem come de tudo continua a comer de tudo, ao apertar e ao alargar", () => {
    const omnivore = stored({
      allergies: [],
      likedFoods: eatable({ diet: "omnivore", allergies: [] }),
    });
    const vegan = change(omnivore, { diet: "vegan" });
    expect(vegan).toEqual({ liked: eatable({ diet: "vegan", allergies: [] }), added: [] });
    const back = change(stored({ allergies: [], diet: "vegan", likedFoods: vegan.liked }), {
      diet: "omnivore",
    });
    expect([...back.liked].sort()).toEqual([...omnivore.likedFoods].sort());
  });

  it("com proteína que chegue, só saem os alimentos excluídos", () => {
    const profile = stored({ likedFoods: ["peito-frango", "ovo", "skyr-natural", "tofu-firme"] });
    expect(change(profile, { diet: "vegetarian" })).toEqual({
      liked: ["ovo", "skyr-natural", "tofu-firme"],
      added: [],
    });
  });

  it("com poucas fontes de proteína, a app junta as que faltam para o mínimo", () => {
    const { liked, added } = change(stored(), { diet: "vegetarian" });
    expect(added).toHaveLength(MIN_LIKED_PROTEINS - 1);
    expect(liked).toEqual(["ovo", "arroz-branco", ...added]);
    expect(proteinCount(liked, FOOD_INDEX)).toBe(MIN_LIKED_PROTEINS);
    for (const id of added)
      expect(isAllowed(FOOD_INDEX.get(id)!, { diet: "vegetarian", allergies: ["peanut"] })).toBe(
        true,
      );
    expect(save("restrictions", stored(), { diet: "vegetarian" }).likedFoods).toEqual(liked);
  });

  it("mesmo vegana e com todas as alergias há fontes de proteína que chegam", () => {
    const { liked } = change(stored(), { diet: "vegan", allergies: [...ALLERGENS] });
    expect(proteinCount(liked, FOOD_INDEX)).toBeGreaterThanOrEqual(MIN_LIKED_PROTEINS);
  });
});
