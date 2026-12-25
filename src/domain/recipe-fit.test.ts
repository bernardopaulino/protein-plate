import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FOODS } from "@/content/foods.generated";
import { defaultPortion, type FoodIndex } from "./food";
import { allowedFoods } from "./preferences";
import { dayRecipeBases } from "./recipe-day";
import { needsBoiling, recipeBase } from "./recipe-base";
import { fitProtein, kitchenGrams, proteinPerServingOf } from "./recipe-fit";
import {
  GROUP_MAX_G,
  LIMIT_GROUPS,
  groupGrams,
  proteinReachOf,
  servingMaxGrams,
} from "./serving-limits";

const INDEX: FoodIndex = new Map(FOODS.map((f) => [f.id, f]));
const ALLOWED = allowedFoods(FOODS, { diet: "omnivore", allergies: [] }).filter(
  (f) => f.role !== "pantry",
);

const frangoComArroz = [
  { foodId: "peito-frango", grams: 300 },
  { foodId: "arroz-branco", grams: 160 },
  { foodId: "brocolos", grams: 200 },
  { foodId: "azeite", grams: 10 },
];

describe("ajuste da proteína da receita", () => {
  it("dentro da margem de 10%, não mexe", () => {
    const now = proteinPerServingOf(frangoComArroz, 2, INDEX);
    const result = fitProtein(frangoComArroz, 2, now * 1.05, INDEX);
    expect(result.adjusted).toBe(false);
    expect(result.ingredients).toEqual(frangoComArroz);
  });

  it("sobe a proteína mexendo só nas fontes de proteína", () => {
    const result = fitProtein(frangoComArroz, 2, 60, INDEX);
    expect(result.adjusted).toBe(true);
    const after = proteinPerServingOf(result.ingredients, 2, INDEX);
    expect(Math.abs(after - 60)).toBeLessThanOrEqual(60 * 0.1);
    // Rice, broccoli and olive oil stay as they were
    expect(result.ingredients.slice(1)).toEqual(frangoComArroz.slice(1));
    expect(result.ingredients[0]!.grams % 5).toBe(0);
  });

  it("desce a proteína até ao limite (×0,4), dentro da margem de aceitação", () => {
    const result = fitProtein(frangoComArroz, 2, 20, INDEX);
    const after = proteinPerServingOf(result.ingredients, 2, INDEX);
    expect(Math.abs(after - 20)).toBeLessThanOrEqual(20 * 0.2);
    expect(result.ingredients[0]!.grams).toBeGreaterThanOrEqual(40);
  });

  it("ovos em ovos inteiros por dose", () => {
    const omelete = [
      { foodId: "ovo", grams: 100 },
      { foodId: "espinafres", grams: 50 },
    ];
    const result = fitProtein(omelete, 1, 25, INDEX);
    const egg = defaultPortion(INDEX.get("ovo")!).grams;
    expect(result.ingredients[0]!.grams % egg).toBe(0);
    expect(result.ingredients[0]!.grams).toBeGreaterThan(100);
  });

  it("nunca passa de 200 g de frango por dose", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 10, max: 100 }),
        fc.integer({ min: 1, max: 4 }),
        (target, servings) => {
          const recipe = frangoComArroz.map((i) => ({ ...i, grams: (i.grams / 2) * servings }));
          const { ingredients } = fitProtein(recipe, servings, target, INDEX);
          const chicken = ingredients[0]!.grams / servings;
          expect(chicken).toBeLessThanOrEqual(GROUP_MAX_G.meatFish);
          expect(chicken).toBeGreaterThanOrEqual(20);
        },
      ),
    );
  });
});

describe("quantidades realistas", () => {
  it("corta o exagero da IA mesmo quando a proteína já bate certo", () => {
    const huge = [
      { foodId: "peito-frango", grams: 400 },
      { foodId: "arroz-branco", grams: 80 },
    ];
    const target = proteinPerServingOf(huge, 1, INDEX);
    const result = fitProtein(huge, 1, target, INDEX);
    expect(result.adjusted).toBe(true);
    expect(result.ingredients[0]!.grams).toBe(200);
    expect(result.ingredients[1]).toEqual(huge[1]);
  });

  it("o que a carne não pode dar vai para o complemento", () => {
    const result = fitProtein(
      [
        { foodId: "peito-frango", grams: 150 },
        { foodId: "grao-bico-lata", grams: 100 },
        { foodId: "arroz-branco", grams: 80 },
      ],
      1,
      70,
      INDEX,
    );
    expect(result.ingredients[0]!.grams).toBe(200);
    expect(result.ingredients[1]!.grams).toBeGreaterThan(150);
    expect(proteinPerServingOf(result.ingredients, 1, INDEX)).toBeGreaterThan(70 * 0.9);
  });

  it("corta acompanhamentos exagerados para 2 porções, sem mexer nos normais", () => {
    const { ingredients, adjusted } = fitProtein(
      [
        { foodId: "peito-frango", grams: 200 },
        { foodId: "arroz-branco", grams: 240 },
        { foodId: "brocolos", grams: 150 },
        { foodId: "alho", grams: 8 },
      ],
      1,
      60,
      INDEX,
    );
    expect(adjusted).toBe(true);
    expect(ingredients.map((i) => i.grams)).toEqual([200, 160, 150, 8]);
  });

  it("um acompanhamento absurdo não é disfarçado: fica para a validação recusar", () => {
    const tomato = [
      { foodId: "peito-frango", grams: 200 },
      { foodId: "tomate", grams: 2500 },
    ];
    const { ingredients } = fitProtein(tomato, 1, 60, INDEX);
    expect(ingredients[1]!.grams).toBeGreaterThan(servingMaxGrams(INDEX.get("tomate")!));
  });

  it("dois feijões partilham os 300 g e o que falta vai para outra fonte", () => {
    const beans = [
      { foodId: "feijao-branco", grams: 340 },
      { foodId: "feijao-preto", grams: 340 },
    ];
    const alone = fitProtein(beans, 1, 70, INDEX).ingredients;
    expect(groupGrams("pulses", alone, INDEX)).toBe(300);
    const withTofu = fitProtein([...beans, { foodId: "tofu-firme", grams: 125 }], 1, 70, INDEX);
    expect(groupGrams("pulses", withTofu.ingredients, INDEX)).toBeLessThanOrEqual(300);
    expect(withTofu.ingredients.at(-1)!.grams).toBeGreaterThan(200);
  });

  it("dois peixes arredondados para cima não passam dos 200 g", () => {
    // Scaled to 200 g they are 112.5 g and 87.5 g, which round to 115 g and 90 g
    const fish = [
      { foodId: "salmao", grams: 135 },
      { foodId: "bacalhau-demolhado", grams: 105 },
    ];
    const target = proteinPerServingOf(fish, 1, INDEX);
    expect(fitProtein(fish, 1, target, INDEX).ingredients).toEqual([
      { foodId: "salmao", grams: 110 },
      { foodId: "bacalhau-demolhado", grams: 90 },
    ]);
  });

  it("propriedade: para quaisquer alimentos, quantidades e doses, respeita todos os limites", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.record({
            foodId: fc.constantFrom(...FOODS.map((f) => f.id)),
            perServing: fc.integer({ min: 5, max: 800 }),
          }),
          { minLength: 1, maxLength: 6, selector: (i) => i.foodId },
        ),
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 10, max: 100 }),
        (sources, servings, target) => {
          const recipe = sources.map((s) => ({ foodId: s.foodId, grams: s.perServing * servings }));
          const { ingredients } = fitProtein(recipe, servings, target, INDEX);
          for (const group of LIMIT_GROUPS) {
            const grams = groupGrams(group, ingredients, INDEX) / servings;
            expect(grams).toBeLessThanOrEqual(GROUP_MAX_G[group]);
          }
          for (const i of ingredients) {
            expect(i.grams).toBeGreaterThan(0);
            const food = INDEX.get(i.foodId)!;
            const written = sources.find((s) => s.foodId === i.foodId)!.perServing;
            // Sides far over their limit are left for the validation
            const max = food.role === "protein" ? 0 : written * 0.4;
            expect(i.grams / servings).toBeLessThanOrEqual(
              Math.max(servingMaxGrams(food), max) + 1e-9,
            );
          }
        },
      ),
    );
  });
});

describe("gramas de cozinha", () => {
  it("múltiplos de 5 a partir de 20 g, pelo menos 1 g abaixo disso, ovos inteiros por dose", () => {
    expect(kitchenGrams("peito-frango", 123, 1, INDEX)).toBe(125);
    expect(kitchenGrams("azeite", 7.4, 1, INDEX)).toBe(7);
    expect(kitchenGrams("sal", 0.2, 1, INDEX)).toBe(1);
    const egg = defaultPortion(INDEX.get("ovo")!).grams;
    expect(kitchenGrams("ovo", egg * 2.4 * 2, 2, INDEX)).toBe(egg * 2 * 2);
    expect(kitchenGrams("ovo", egg * 0.2, 1, INDEX)).toBe(egg);
  });

  it("ids que já não estão no catálogo não contam proteína nem mudam", () => {
    const withUnknown = [...frangoComArroz, { foodId: "ja-nao-existe", grams: 50 }];
    expect(proteinPerServingOf(withUnknown, 2, INDEX)).toBe(
      proteinPerServingOf(frangoComArroz, 2, INDEX),
    );
    const result = fitProtein(withUnknown, 2, 60, INDEX);
    expect(result.adjusted).toBe(true);
    expect(result.ingredients.at(-1)).toEqual({ foodId: "ja-nao-existe", grams: 50 });
  });

  it("sem fontes de proteína, não há o que ajustar", () => {
    const rice = [{ foodId: "arroz-branco", grams: 100 }];
    expect(fitProtein(rice, 1, 30, INDEX)).toEqual({ ingredients: rice, adjusted: false });
  });

  it("uma fonte pequena (menos de 20 g) desce sem arredondar para múltiplos de 5", () => {
    const snack = [
      { foodId: "peito-frango", grams: 12 },
      { foodId: "arroz-branco", grams: 100 },
    ];
    const result = fitProtein(snack, 1, 1, INDEX);
    expect(result.ingredients[0]).toEqual({ foodId: "peito-frango", grams: 12 });
  });
});

describe("base que chega à meta", () => {
  it("sem nada escolhido, a proteína da base chega à meta da refeição", () => {
    for (const [meal, targetG] of [
      ["almoco", 46],
      ["jantar", 60],
      ["lanche", 23],
      ["pequeno-almoco", 40],
    ] as const) {
      for (let seed = 0; seed < 25; seed++) {
        const base = recipeBase({
          meal,
          chosen: [],
          foods: ALLOWED,
          preferred: new Set(),
          preWorkout: false,
          seed,
          targetG,
        });
        const reach = proteinReachOf(base.filter((f) => f.role === "protein"));
        expect(reach, `${meal} seed ${seed}`).toBeGreaterThanOrEqual(targetG * 0.85);
      }
    }
  });

  it("proteína escolhida pela pessoa: a app respeita-a, mesmo que não chegue à meta", () => {
    const grao = ALLOWED.find((f) => f.id === "grao-bico-lata")!;
    const base = recipeBase({
      meal: "almoco",
      chosen: [grao],
      foods: ALLOWED,
      preferred: new Set(),
      preWorkout: false,
      seed: 0,
      targetG: 46,
    });
    expect(base[0]!.id).toBe("grao-bico-lata");
    expect(base.filter((f) => f.role === "protein").map((f) => f.id)).toEqual(["grao-bico-lata"]);
  });
});

describe("base sem cozinhar e dia completo", () => {
  it("só airfryer (sem fogão nem micro-ondas): a app não escolhe nada que se coza em água", () => {
    for (const meal of ["almoco", "jantar", "pequeno-almoco"] as const) {
      for (let seed = 0; seed < 30; seed++) {
        const base = recipeBase({
          meal,
          chosen: [],
          foods: ALLOWED,
          preferred: new Set(),
          preWorkout: false,
          seed,
          canBoil: false,
          targetG: 40,
        });
        expect(
          base.filter(needsBoiling).map((f) => f.id),
          `${meal} ${seed}`,
        ).toEqual([]);
      }
    }
    // Rice, pasta and dried legumes get boiled; bread, oats, potatoes and canned foods don't
    const ids = ALLOWED.filter(needsBoiling).map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["arroz-branco", "massa-trigo", "trigo-sarraceno"]));
    for (const id of ["pao-integral", "aveia-flocos", "batata-doce", "grao-bico-lata"]) {
      expect(ids).not.toContain(id);
    }
  });

  it("sem cozinhar: a app só completa com alimentos sem preparação", () => {
    for (let seed = 0; seed < 20; seed++) {
      const base = recipeBase({
        meal: "almoco",
        chosen: [],
        foods: ALLOWED,
        preferred: new Set(),
        preWorkout: false,
        seed,
        noCooking: true,
      });
      expect(base.length).toBeGreaterThan(0);
      expect(base.every((f) => f.ease === 1)).toBe(true);
    }
  });

  it("dia completo: uma base por refeição, sem repetir alimentos", () => {
    const meals = ["pequeno-almoco", "almoco", "lanche", "jantar"] as const;
    for (let seed = 0; seed < 20; seed++) {
      const bases = dayRecipeBases({
        meals,
        foods: ALLOWED,
        preferred: new Set(),
        preWorkoutMeal: "lanche",
        noCooking: false,
        canBoil: true,
        seed,
        targets: new Map(),
      });
      expect([...bases.keys()]).toEqual(meals);
      const all = [...bases.values()].flat().map((f) => f.id);
      expect(new Set(all).size).toBe(all.length);
      for (const base of bases.values()) expect(base.some((f) => f.role === "protein")).toBe(true);
    }
  });

  it("dia completo com poucos alimentos de que gosta: repete só quando não há alternativa", () => {
    const few = ALLOWED.filter((f) => ["peito-frango", "arroz-branco"].includes(f.id));
    const bases = dayRecipeBases({
      meals: ["almoco", "jantar"],
      foods: few,
      preferred: new Set(),
      preWorkoutMeal: null,
      noCooking: false,
      canBoil: true,
      seed: 0,
      targets: new Map(),
    });
    expect(bases.get("almoco")!.map((f) => f.id)).toContain("peito-frango");
    expect(bases.get("jantar")!.map((f) => f.id)).toContain("peito-frango");
  });
});
