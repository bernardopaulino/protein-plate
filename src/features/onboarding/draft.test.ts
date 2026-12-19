import { describe, expect, it } from "vitest";
import { FOOD_INDEX } from "@/content/catalog";
import { preferencesInputSchema, type ClientProfile } from "@/domain/contracts/profile";
import {
  dailyTarget,
  MANUAL_TARGET_LIMITS,
  WEIGHT_HARD_LIMITS,
  WEIGHT_LIMITS,
} from "@/domain/goal";
import {
  goalState,
  allergiesNeedConsent,
  initialDraft,
  parseNumber,
  stepIsValid,
  stepsFor,
  toInput,
  training,
  type Draft,
} from "./draft";

const PROTEINS = ["peito-frango", "ovo", "atum-lata-natural"].filter((id) => FOOD_INDEX.has(id));

const draft = (patch: Partial<Draft> = {}): Draft => ({
  ...initialDraft(null),
  weightText: "70",
  likedFoods: PROTEINS,
  ...patch,
});

describe("números escritos à mão", () => {
  it("aceita vírgula e ignora espaços; vazio não é número", () => {
    expect(parseNumber(" 72,5 ")).toBe(72.5);
    expect(parseNumber("")).toBeNaN();
    expect(parseNumber("abc")).toBeNaN();
  });
});

describe("meta", () => {
  it("vem do peso e da intensidade", () => {
    const d = draft({ weightText: "70", intensity: "alta" });
    expect(goalState(d).target).toBe(dailyTarget(70, "alta"));
    expect(stepIsValid("goal", d, FOOD_INDEX)).toBe(true);
  });

  it("um peso fora do habitual pede confirmação antes de contar", () => {
    const unusual = String(WEIGHT_LIMITS.max + 10);
    expect(goalState(draft({ weightText: unusual })).target).toBeNull();
    expect(goalState(draft({ weightText: unusual, weightConfirmed: true })).target).not.toBeNull();
    expect(goalState(draft({ weightText: String(WEIGHT_HARD_LIMITS.max + 1) })).weightOk).toBe(
      false,
    );
  });

  it("a meta manual tem de estar nos limites", () => {
    const ok = draft({ manual: true, manualText: String(MANUAL_TARGET_LIMITS.min) });
    const low = draft({ manual: true, manualText: String(MANUAL_TARGET_LIMITS.min - 1) });
    expect(goalState(ok).target).toBe(MANUAL_TARGET_LIMITS.min);
    expect(goalState(low).target).toBeNull();
  });
});

describe("passos", () => {
  it("pelo menos 2 refeições e algum equipamento", () => {
    expect(stepIsValid("meals", draft({ meals: ["almoco"] }), FOOD_INDEX)).toBe(false);
    expect(stepIsValid("meals", draft({ meals: ["almoco", "jantar"] }), FOOD_INDEX)).toBe(true);
    expect(stepIsValid("kitchen", draft({ equipment: [] }), FOOD_INDEX)).toBe(false);
  });

  it("os alimentos precisam de fontes de proteína suficientes (que a dieta permita)", () => {
    expect(PROTEINS).toHaveLength(3);
    expect(stepIsValid("foods", draft(), FOOD_INDEX)).toBe(true);
    expect(stepIsValid("foods", draft({ likedFoods: PROTEINS.slice(0, 1) }), FOOD_INDEX)).toBe(
      false,
    );
    // Vegetarian: chicken and tuna no longer count
    expect(stepIsValid("foods", draft({ diet: "vegetarian" }), FOOD_INDEX)).toBe(false);
  });

  it("o peso sem consentimento não trava o formulário", () => {
    expect(stepIsValid("restrictions", draft(), FOOD_INDEX)).toBe(true);
    expect(stepIsValid("summary", draft(), FOOD_INDEX)).toBe(true);
  });

  it("as alergias pedem consentimento no próprio passo", () => {
    const withAllergy = draft({ allergies: ["gluten"] });
    expect(allergiesNeedConsent(withAllergy)).toBe(true);
    expect(stepIsValid("restrictions", withAllergy, FOOD_INDEX)).toBe(false);
    expect(stepIsValid("restrictions", { ...withAllergy, healthConsent: true }, FOOD_INDEX)).toBe(
      true,
    );
  });
});

describe("treino", () => {
  it("sem treino não há refeições de treino", () => {
    expect(training(draft({ trains: false, postWorkoutMeal: "jantar" }))).toEqual({
      preWorkoutMeal: null,
      postWorkoutMeal: null,
    });
  });
});

describe("pedido para o servidor", () => {
  it("com meta manual não manda o peso, e passa no contrato", () => {
    const input = toInput(
      draft({ manual: true, manualText: "130", weightText: "70", healthConsent: false }),
      FOOD_INDEX,
    );
    expect(input.weightKg).toBeNull();
    expect(input.manualTargetG).toBe(130);
    expect(preferencesInputSchema.safeParse(input).success).toBe(true);
  });

  it("com peso e sem consentimento, guarda só a meta calculada", () => {
    const input = toInput(draft({ weightText: "70", intensity: "alta" }), FOOD_INDEX);
    expect(input.weightKg).toBeNull();
    expect(input.manualTargetG).toBe(dailyTarget(70, "alta"));
    expect(preferencesInputSchema.safeParse(input).success).toBe(true);
  });

  it("com peso e consentimento, manda o peso e as refeições ordenadas", () => {
    const input = toInput(
      draft({ meals: ["jantar", "pequeno-almoco", "almoco"], healthConsent: true }),
      FOOD_INDEX,
    );
    expect(input.weightKg).toBe(70);
    expect(input.manualTargetG).toBeNull();
    expect(input.meals).toEqual(["pequeno-almoco", "almoco", "jantar"]);
    expect(preferencesInputSchema.safeParse(input).success).toBe(true);
  });
});

describe("formulário inicial", () => {
  it("são 3 passos e a pessoa começa a comer de tudo", () => {
    expect(stepsFor("onboarding")).toEqual(["goal", "meals", "restrictions"]);
    expect(stepsFor("edit")).toContain("foods");
    const fresh = initialDraft(null, PROTEINS);
    expect(fresh.likedFoods).toEqual(PROTEINS);
    expect(stepIsValid("foods", { ...fresh, weightText: "70" }, FOOD_INDEX)).toBe(true);
  });
});

describe("rascunho inicial", () => {
  it("de um perfil concluído, retoma o que a pessoa escolheu", () => {
    const profile: ClientProfile = {
      dailyTargetG: 120,
      intensity: "moderada",
      weightKg: 64.5,
      manualTarget: false,
      meals: ["almoco", "jantar"],
      preWorkoutMeal: null,
      postWorkoutMeal: "jantar",
      diet: "omnivore",
      allergies: [],
      likedFoods: PROTEINS,
      equipment: ["stove"],
      cookMinutes: 20,
      onboarded: true,
      healthConsent: true,
    };
    const d = initialDraft(profile);
    expect(d.weightText).toBe("64,5");
    expect(d.weightConfirmed).toBe(true);
    expect(d.trains).toBe(true);
    expect(d.meals).toEqual(["almoco", "jantar"]);
    expect(d.meals).not.toBe(profile.meals);
  });
});
