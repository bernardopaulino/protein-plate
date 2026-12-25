import { count, eq } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PlanItemInput } from "@/domain/contracts/plan";
import { preferencesInputSchema, type PreferencesInput } from "@/domain/contracts/profile";
import { isAllowed } from "@/domain/preferences";
import { totalProtein } from "@/domain/protein";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { recipePlate } from "@/content/food-images";
import { account, session, user } from "@/server/db/auth-schema";
import {
  dayLogs,
  dayPlans,
  foods,
  mealRecipes,
  planItems,
  profiles,
  recipeIngredients,
  recipes,
  savedRecipes,
  userRecipes,
} from "@/server/db/schema";
import {
  RECIPE_HISTORY_MAX,
  listRecentRecipes,
  recordRecipeHistory,
  isRecipeSaved,
  listSavedRecipes,
  setRecipeSaved,
} from "@/server/services/user-recipes";
import { addDayItem, loadDay, loadDayState, saveDayItems } from "@/server/services/day";
import { exportUserData } from "@/server/services/data-export";
import {
  loadMealRecipeIds,
  loadRecipeBook,
  putRecipeInMeal,
  removeMealRecipes,
} from "@/server/services/meal-recipes";
import { loadProfile, recordConsent, setShowKcal } from "@/server/services/profile";
import { savePreferences } from "@/server/services/preferences";
import { cleanUpExpiredRows } from "@/server/services/cleanup";
import { createTestD1, createUser, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});

const preferences: PreferencesInput = {
  weightKg: 80,
  intensity: "alta",
  manualTargetG: null,
  meals: ["pequeno-almoco", "almoco", "lanche", "jantar"],
  preWorkoutMeal: "lanche",
  postWorkoutMeal: "jantar",
  diet: "omnivore",
  allergies: [],
  likedFoods: ["skyr-natural", "peito-frango", "ovo", "atum-lata-natural", "arroz-branco"],
  equipment: ["stove", "microwave"],
  cookMinutes: 20,
  healthConsent: true,
};

async function onboard(id: string, overrides: Partial<PreferencesInput> = {}) {
  const result = await savePreferences(
    t.db,
    id,
    { ...preferences, ...overrides },
    CATALOG,
    FOOD_INDEX,
  );
  if (!result.ok) throw new Error(result.code);
  return result.day;
}

/** Saves on top of what is stored, as the screen does right after loading the day. */
async function saveDay(userId: string, dayItems: PlanItemInput[]) {
  const { revision } = await loadDayState(t.db, userId);
  return saveDayItems(t.db, userId, dayItems, FOOD_INDEX, { baseRevision: revision });
}

const items: PlanItemInput[] = [
  {
    id: "a",
    meal: "pequeno-almoco",
    foodId: "skyr-natural",
    portionId: "skyr-natural:iogurte",
    count: 1,
  },
  { id: "b", meal: "almoco", foodId: "peito-frango", portionId: "peito-frango:peito", count: 1.5 },
];

async function insertRecipe(id: string) {
  await t.db.insert(recipes).values({
    id,
    cacheKey: `key-${id}`,
    locale: "pt",
    title: "Receita",
    summary: "Resumo",
    meal: "almoco",
    postWorkout: false,
    servings: 1,
    prepMinutes: 10,
    steps: ["a", "b"],
    proteinPerServingG: 30,
    mealTargetG: 40,
    model: "mock",
    promptVersion: 1,
    foodDataVersion: 1,
    createdAt: Date.now(),
  });
}

describe("catálogo na D1", () => {
  it("o seed coincide com o módulo tipado", async () => {
    const [row] = await t.db.select({ n: count() }).from(foods);
    expect(row?.n).toBe(FOOD_INDEX.size);
    const [frango] = await t.db.select().from(foods).where(eq(foods.id, "peito-frango"));
    expect(frango?.proteinPer100g).toBe(FOOD_INDEX.get("peito-frango")?.proteinPer100g);
  });
});

describe("preferências e formulário de boas-vindas (dois utilizadores)", () => {
  it("calcula a meta pelo peso, guarda tudo e cria o dia exemplo da pessoa", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    const dayAna = await onboard(ana);
    const dayRui = await onboard(rui, {
      weightKg: 60,
      diet: "vegetarian",
      allergies: ["peanut"],
      likedFoods: ["tofu-firme", "grao-bico-lata", "iogurte-grego-natural", "peito-frango"],
    });

    expect(dayAna.profile?.dailyTargetG).toBe(160);
    expect(dayAna.profile?.weightKg).toBe(80);
    expect(dayAna.profile?.onboardedAt).toBeTypeOf("number");
    expect(dayAna.profile?.healthConsentAt).toBeTypeOf("number");
    expect(dayAna.profile?.preWorkoutMeal).toBe("lanche");
    expect(dayAna.items.length).toBeGreaterThan(0);
    const total = totalProtein(dayAna.items, FOOD_INDEX);
    expect(total).toBeGreaterThanOrEqual(160);
    expect(total).toBeLessThanOrEqual(176);

    // The meat Rui picked is dropped (he is vegetarian) and the day only has what he can eat
    const rui0 = await loadProfile(t.db, rui);
    expect(rui0?.dailyTargetG).toBe(120);
    expect(rui0?.likedFoods).toEqual(["tofu-firme", "grao-bico-lata", "iogurte-grego-natural"]);
    for (const item of dayRui.items) {
      expect(isAllowed(FOOD_INDEX.get(item.foodId)!, rui0!), item.foodId).toBe(true);
    }
    // Each user only sees their own
    expect((await loadDay(t.db, ana)).profile?.diet).toBe("omnivore");
    expect((await loadDay(t.db, rui)).profile?.diet).toBe("vegetarian");
  });

  it('"Como de tudo": todos os alimentos fora da despensa cabem no contrato e ficam guardados', async () => {
    const id = await createUser(t.db);
    const all = CATALOG.filter((f) => f.role !== "pantry").map((f) => f.id);
    const input = { ...preferences, likedFoods: all };
    expect(preferencesInputSchema.safeParse(input).success).toBe(true);
    await onboard(id, { likedFoods: all });
    expect((await loadProfile(t.db, id))?.likedFoods).toHaveLength(all.length);
  });

  it("meta manual sem peso: não guarda dados de saúde", async () => {
    const id = await createUser(t.db);
    const day = await onboard(id, { weightKg: null, manualTargetG: 130, healthConsent: false });
    expect(day.profile?.dailyTargetG).toBe(130);
    expect(day.profile?.weightKg).toBeNull();
    expect(day.profile?.healthConsentAt).toBeNull();
    expect(day.profile?.manualTarget).toBe(true);
  });

  it("recusa menos de 3 fontes de proteína que a pessoa possa comer", async () => {
    const id = await createUser(t.db);
    const result = await savePreferences(
      t.db,
      id,
      { ...preferences, diet: "vegan", likedFoods: ["peito-frango", "ovo", "tofu-firme"] },
      CATALOG,
      FOOD_INDEX,
    );
    expect(result).toEqual({ ok: false, code: "liked_foods" });
    expect(await loadProfile(t.db, id)).toBeNull();
  });

  it("ao editar, mantém o dia que ainda cabe e tira o que deixou de caber", async () => {
    const id = await createUser(t.db);
    const first = await onboard(id);
    await saveDay(id, items);
    const onboardedAt = first.profile?.onboardedAt;

    const edited = await onboard(id, { diet: "pescatarian" });
    expect(edited.items.map((i) => i.foodId)).toEqual(["skyr-natural"]);
    expect(edited.profile?.onboardedAt).toBe(onboardedAt);

    // With nothing that fits, it falls back to the sample day (vegan)
    const vegan = await onboard(id, {
      diet: "vegan",
      likedFoods: ["tofu-firme", "grao-bico-lata", "lentilhas-castanhas"],
    });
    expect(vegan.items.length).toBeGreaterThan(0);
    for (const item of vegan.items) {
      expect(isAllowed(FOOD_INDEX.get(item.foodId)!, vegan.profile!), item.foodId).toBe(true);
    }
  });

  it("regista a versão 2 do consentimento sem dar o formulário por concluído", async () => {
    const id = await createUser(t.db);
    await recordConsent(t.db, id);
    const profile = await loadProfile(t.db, id);
    const [row] = await t.db.select().from(profiles).where(eq(profiles.userId, id));
    expect(row?.consentVersion).toBe(2);
    expect(row?.consentedAt).toBeTypeOf("number");
    expect(profile?.onboardedAt).toBeNull();
  });
});

describe("mostrar calorias (dois utilizadores)", () => {
  it("desligado por defeito; cada pessoa muda só o seu e o formulário não lhe mexe", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    await onboard(ana);
    await onboard(rui);
    expect((await loadProfile(t.db, ana))?.showKcal).toBe(false);

    expect(await setShowKcal(t.db, ana, true)).toBe(true);
    expect((await loadProfile(t.db, ana))?.showKcal).toBe(true);
    expect((await loadProfile(t.db, rui))?.showKcal).toBe(false);

    // Editing the preferences keeps the choice; the export includes it
    await onboard(ana, { cookMinutes: 30 });
    expect((await loadProfile(t.db, ana))?.showKcal).toBe(true);
    expect((await exportUserData(t.db, ana)).profile?.showKcal).toBe(true);

    expect(await setShowKcal(t.db, ana, false)).toBe(true);
    expect((await loadProfile(t.db, ana))?.showKcal).toBe(false);
  });

  it("sem perfil não grava nada", async () => {
    const id = await createUser(t.db);
    expect(await setShowKcal(t.db, id, true)).toBe(false);
    expect(await loadProfile(t.db, id)).toBeNull();
  });
});

describe("dia (dois utilizadores)", () => {
  it("sem formulário concluído não guarda nada", async () => {
    const id = await createUser(t.db);
    expect(await saveDay(id, items)).toEqual({ status: "no_profile" });
    await recordConsent(t.db, id);
    expect(await saveDay(id, items)).toEqual({ status: "no_profile" });
  });

  it("cada pessoa só escreve o seu dia; ids gerados no servidor", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    await onboard(ana);
    await onboard(rui);
    await saveDay(ana, items);
    await saveDay(rui, [items[0]!]);
    const dayAna = await loadDay(t.db, ana);
    expect(dayAna.items.map((i) => i.foodId)).toEqual(["skyr-natural", "peito-frango"]);
    expect((await loadDay(t.db, rui)).items).toHaveLength(1);
    expect(dayAna.items.some((i) => i.id === "a")).toBe(false);
  });

  it("revisão: cada escrita avança uma; gravar sobre uma revisão antiga não escreve e devolve o dia mais recente", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    await onboard(ana);
    await onboard(rui);
    // Two tabs open on the same day
    const opened = (await loadDayState(t.db, ana)).revision;
    const first = await saveDayItems(t.db, ana, items, FOOD_INDEX, { baseRevision: opened });
    expect(first).toEqual({ status: "saved", revision: opened + 1 });

    const stale = await saveDayItems(t.db, ana, [items[0]!], FOOD_INDEX, {
      baseRevision: opened,
    });
    expect(stale.status).toBe("conflict");
    if (stale.status !== "conflict") return;
    expect(stale.revision).toBe(opened + 1);
    expect(stale.items.map((i) => i.foodId)).toEqual(["skyr-natural", "peito-frango"]);
    // Nothing was written: the day and its revision are still the first tab's
    const after = await loadDayState(t.db, ana);
    expect(after.revision).toBe(opened + 1);
    expect(after.items.map((i) => i.foodId)).toEqual(["skyr-natural", "peito-frango"]);
    // The other tab, now on the latest revision, saves normally; Rui's day never moved
    expect(
      await saveDayItems(t.db, ana, [items[0]!], FOOD_INDEX, { baseRevision: stale.revision }),
    ).toEqual({ status: "saved", revision: opened + 2 });
    expect((await loadDayState(t.db, rui)).revision).toBe(opened);
  });

  it("revisão: duas gravações ao mesmo tempo sobre a mesma revisão, só uma escreve", async () => {
    const id = await createUser(t.db);
    await onboard(id);
    const { revision } = await loadDayState(t.db, id);
    const results = await Promise.all([
      saveDayItems(t.db, id, items, FOOD_INDEX, { baseRevision: revision }),
      saveDayItems(t.db, id, [items[0]!], FOOD_INDEX, { baseRevision: revision }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["conflict", "saved"]);
    const winner = results.findIndex((r) => r.status === "saved");
    const day = await loadDayState(t.db, id);
    expect(day.revision).toBe(revision + 1);
    expect(day.items).toHaveLength(winner === 0 ? 2 : 1);
  });

  it("revisão: o catálogo e as preferências avançam-na, e o ecrã antigo recebe o dia com essas mudanças", async () => {
    const id = await createUser(t.db);
    await onboard(id);
    await saveDay(id, items);
    const screen = (await loadDayState(t.db, id)).revision;

    const added = await addDayItem(
      t.db,
      id,
      { meal: "jantar", foodId: "ovo", portionId: "ovo:ovo", count: 1 },
      FOOD_INDEX,
    );
    expect(added).toBe("ok");
    await onboard(id, { cookMinutes: 30 });

    const result = await saveDayItems(t.db, id, [], FOOD_INDEX, { baseRevision: screen });
    expect(result.status).toBe("conflict");
    if (result.status !== "conflict") return;
    expect(result.revision).toBe(screen + 2);
    expect(result.items.map((i) => i.foodId)).toEqual(["skyr-natural", "peito-frango", "ovo"]);
  });

  it("revisão: as mudanças do servidor ao mesmo tempo tentam outra vez e nenhuma se perde", async () => {
    const id = await createUser(t.db);
    await onboard(id);
    await saveDay(id, []);
    const foodsToAdd = [
      { meal: "almoco", foodId: "peito-frango", portionId: "peito-frango:peito", count: 1 },
      { meal: "jantar", foodId: "ovo", portionId: "ovo:ovo", count: 1 },
      {
        meal: "pequeno-almoco",
        foodId: "skyr-natural",
        portionId: "skyr-natural:iogurte",
        count: 1,
      },
    ] as const;
    const results = await Promise.all(
      foodsToAdd.map((item) => addDayItem(t.db, id, { ...item }, FOOD_INDEX)),
    );
    expect(results).toEqual(["ok", "ok", "ok"]);
    const day = await loadDayState(t.db, id);
    expect(day.items.map((i) => i.foodId).sort()).toEqual(["ovo", "peito-frango", "skyr-natural"]);
  });

  it("ignora alimentos que não existem, refeições fora do dia e o que as restrições excluem", async () => {
    const id = await createUser(t.db);
    await onboard(id, { allergies: ["milk"] });
    await saveDay(id, [
      ...items,
      { id: "x", meal: "jantar", foodId: "nao-existe", portionId: "nao-existe:dose", count: 1 },
      {
        id: "y",
        meal: "ceia",
        foodId: "peito-frango",
        portionId: "peito-frango:peito",
        count: 1,
      },
    ]);
    expect((await loadDay(t.db, id)).items.map((i) => i.foodId)).toEqual(["peito-frango"]);
  });

  it("adicionar ao dia (catálogo): soma porções e respeita o perfil de cada pessoa", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    await onboard(ana);
    await onboard(rui, {
      diet: "vegetarian",
      likedFoods: ["tofu-firme", "grao-bico-lata", "iogurte-grego-natural"],
    });
    await saveDay(ana, [items[1]!]);
    const chicken = {
      meal: "almoco",
      foodId: "peito-frango",
      portionId: "peito-frango:peito",
    } as const;

    expect(await addDayItem(t.db, ana, { ...chicken, count: 1 }, FOOD_INDEX)).toBe("ok");
    const dayAna = await loadDay(t.db, ana);
    expect(dayAna.items).toHaveLength(1);
    expect(dayAna.items[0]?.count).toBe(2.5);

    // Vegetarian: no chicken; nor meals the user does not have
    expect(await addDayItem(t.db, rui, { ...chicken, count: 1 }, FOOD_INDEX)).toBe("not_allowed");
    expect(
      await addDayItem(
        t.db,
        rui,
        { meal: "ceia", foodId: "tofu-firme", portionId: "tofu-firme:meio-bloco", count: 1 },
        FOOD_INDEX,
      ),
    ).toBe("not_allowed");
    expect(
      await addDayItem(
        t.db,
        rui,
        { ...chicken, foodId: "nao-existe", portionId: "nao-existe:dose", count: 1 },
        FOOD_INDEX,
      ),
    ).toBe("not_allowed");
    expect(
      await addDayItem(
        t.db,
        rui,
        { meal: "almoco", foodId: "tofu-firme", portionId: "tofu-firme:meio-bloco", count: 1 },
        FOOD_INDEX,
      ),
    ).toBe("ok");
    // Ana's day did not change with Rui's requests
    expect((await loadDay(t.db, ana)).items).toHaveLength(1);

    const fresh = await createUser(t.db);
    expect(await addDayItem(t.db, fresh, { ...chicken, count: 1 }, FOOD_INDEX)).toBe("no_profile");
  });

  it("a D1 recusa porções fora de 0,5–4 em passos de 0,5", async () => {
    const id = await createUser(t.db);
    await onboard(id);
    const [plan] = await t.db.select().from(dayPlans).where(eq(dayPlans.userId, id));
    await expect(
      t.db.insert(planItems).values({
        id: crypto.randomUUID(),
        planId: plan!.id,
        meal: "almoco",
        foodId: "ovo",
        portionId: "ovo:ovo",
        portionCount: 1.25,
        position: 9,
      }),
    ).rejects.toThrow();
  });
});

describe("receitas guardadas (dois utilizadores)", () => {
  it("cada pessoa vê só as suas", async () => {
    const ana = await createUser(t.db);
    const rui = await createUser(t.db);
    await insertRecipe("rcpAna0001");
    expect(await setRecipeSaved(t.db, ana, "rcpAna0001", true)).toBe(true);
    expect(await setRecipeSaved(t.db, ana, "rcpAna0001", true)).toBe(true); // no duplicates
    expect(await isRecipeSaved(t.db, ana, "rcpAna0001")).toBe(true);
    expect(await isRecipeSaved(t.db, rui, "rcpAna0001")).toBe(false);
    expect(await listSavedRecipes(t.db, ana)).toHaveLength(1);
    expect(await listSavedRecipes(t.db, rui)).toHaveLength(0);
    expect(await setRecipeSaved(t.db, rui, "nao-existe", true)).toBe(false);
    expect(await setRecipeSaved(t.db, ana, "rcpAna0001", false)).toBe(false);
    expect(await listSavedRecipes(t.db, ana)).toHaveLength(0);
  });

  it("exportar devolve só os dados da própria pessoa", async () => {
    const ana = await createUser(t.db, "Ana");
    const rui = await createUser(t.db, "Rui");
    await onboard(ana, { allergies: ["egg"] });
    await saveDay(ana, items);
    await insertRecipe("rcpExport1");
    await setRecipeSaved(t.db, ana, "rcpExport1", true);
    const exported = await exportUserData(t.db, ana);
    expect(exported.account?.name).toBe("Ana");
    expect(exported.day).toHaveLength(2);
    // The user themselves gets all their data, including health data
    expect(exported.profile?.weightKg).toBe(80);
    expect(exported.profile?.allergies).toEqual(["egg"]);
    expect(exported.profile?.likedFoods).toContain("skyr-natural");
    expect(exported.savedRecipes.map((r) => r.id)).toEqual(["rcpExport1"]);
    expect(JSON.stringify(exported)).not.toContain(rui);
  });
});

describe("receitas da pessoa e de cada refeição (dois utilizadores)", () => {
  async function recipeWithIngredients(id: string, servings = 2) {
    await insertRecipe(id);
    await t.db.update(recipes).set({ servings }).where(eq(recipes.id, id));
    await t.db.insert(recipeIngredients).values([
      { recipeId: id, position: 0, foodId: "peito-frango", grams: 300 },
      { recipeId: id, position: 1, foodId: "arroz-branco", grams: 160 },
      { recipeId: id, position: 2, foodId: "azeite", grams: 20 },
    ]);
  }

  it("guardadas: a mais recente primeiro; cada pessoa tem as suas", async () => {
    const ana = await createUser(t.db);
    const rui = await createUser(t.db);
    await insertRecipe("rcpSave001");
    await insertRecipe("rcpSave002");
    await setRecipeSaved(t.db, ana, "rcpSave001", true, 1000);
    await setRecipeSaved(t.db, ana, "rcpSave002", true, 2000);
    await setRecipeSaved(t.db, rui, "rcpSave001", true, 3000);
    expect((await listSavedRecipes(t.db, ana)).map((r) => r.id)).toEqual([
      "rcpSave002",
      "rcpSave001",
    ]);
    expect((await listSavedRecipes(t.db, rui)).map((r) => r.id)).toEqual(["rcpSave001"]);
  });

  it("guardadas: a lista e a exportação levam todas, também acima de 100", async () => {
    const ana = await createUser(t.db);
    const total = 103;
    for (let i = 0; i < total; i++) {
      const id = `rcpAll${String(i).padStart(4, "0")}`;
      if (i === 0) await recipeWithIngredients(id);
      else await insertRecipe(id);
      await setRecipeSaved(t.db, ana, id, true, 1000 + i);
    }
    expect(await listSavedRecipes(t.db, ana)).toHaveLength(total);
    const { savedRecipes: exported } = await exportUserData(t.db, ana);
    expect(exported).toHaveLength(total);
    expect(exported.find((r) => r.id === "rcpAll0000")?.ingredients).toHaveLength(3);
  });

  it("recentes: mais recentes primeiro, sem repetidos, no máximo 50 e só da própria pessoa", async () => {
    const ana = await createUser(t.db);
    const rui = await createUser(t.db);
    await insertRecipe("rcpRec0001");
    await insertRecipe("rcpRec0002");
    await recordRecipeHistory(t.db, ana, "rcpRec0001", 1000);
    await recordRecipeHistory(t.db, ana, "rcpRec0002", 2000);
    await recordRecipeHistory(t.db, ana, "rcpRec0001", 3000);
    expect((await listRecentRecipes(t.db, ana)).map((r) => r.id)).toEqual([
      "rcpRec0001",
      "rcpRec0002",
    ]);
    expect(await listRecentRecipes(t.db, rui)).toEqual([]);

    for (let i = 0; i < RECIPE_HISTORY_MAX + 3; i++) {
      const id = `rcpMax${String(i).padStart(4, "0")}`;
      await insertRecipe(id);
      await recordRecipeHistory(t.db, rui, id, 10_000 + i);
    }
    const [row] = await t.db
      .select({ n: count() })
      .from(userRecipes)
      .where(eq(userRecipes.userId, rui));
    expect(row?.n).toBe(RECIPE_HISTORY_MAX);
  });

  /** Which recipe each meal has, as stored. */
  const linked = async (userId: string) =>
    Object.fromEntries((await loadMealRecipeIds(t.db, userId)).map((r) => [r.meal, r.recipeId]));

  it("usar numa refeição: a receita fica por cima dos alimentos, que não mudam", async () => {
    const ana = await createUser(t.db);
    const rui = await createUser(t.db);
    await onboard(ana);
    await onboard(rui, {
      diet: "vegetarian",
      likedFoods: ["tofu-firme", "grao-bico-lata", "iogurte-grego-natural"],
    });
    await saveDay(ana, items);
    await recipeWithIngredients("rcpUse0001");
    const before = await loadDayState(t.db, ana);

    expect(await putRecipeInMeal(t.db, ana, "rcpUse0001", "almoco")).toBe("ok");
    expect(await loadDayState(t.db, ana)).toEqual(before);
    expect(await linked(ana)).toEqual({ almoco: "rcpUse0001" });
    // It also enters the person's recipes
    expect((await listRecentRecipes(t.db, ana)).map((r) => r.id)).toEqual(["rcpUse0001"]);

    // Vegetarian: a recipe with chicken is refused; Ana's meals never change with Rui's requests
    expect(await putRecipeInMeal(t.db, rui, "rcpUse0001", "almoco")).toBe("not_allowed");
    expect(await linked(rui)).toEqual({});
    // Meals the user does not have, recipes that do not exist, accounts without a plan
    expect(await putRecipeInMeal(t.db, ana, "rcpUse0001", "ceia")).toBe("not_allowed");
    expect(await putRecipeInMeal(t.db, ana, "nao-existe", "almoco")).toBe("not_found");
    const fresh = await createUser(t.db);
    expect(await putRecipeInMeal(t.db, fresh, "rcpUse0001", "almoco")).toBe("no_profile");
    await removeMealRecipes(t.db, rui, ["almoco"]);
    expect(await linked(ana)).toEqual({ almoco: "rcpUse0001" });

    // "Voltar aos alimentos": only the link goes; the recipe stays in the list
    await removeMealRecipes(t.db, ana, ["almoco"]);
    expect(await linked(ana)).toEqual({});
    expect(await loadDayState(t.db, ana)).toEqual(before);
    expect(await listRecentRecipes(t.db, ana)).toHaveLength(1);
  });

  it("mudar os alimentos de uma refeição tira a receita dessa, e só dessa", async () => {
    const ana = await createUser(t.db);
    await onboard(ana);
    await saveDay(ana, items);
    await recipeWithIngredients("rcpChg0001");
    // Dinner has a recipe without having any food
    for (const meal of ["pequeno-almoco", "almoco", "jantar"] as const) {
      expect(await putRecipeInMeal(t.db, ana, "rcpChg0001", meal)).toBe("ok");
    }
    const [skyr, chicken] = items;
    // The same day again (a retry): nothing changes
    await saveDay(ana, items);
    expect(Object.keys(await linked(ana)).sort()).toEqual(["almoco", "jantar", "pequeno-almoco"]);
    // Another portion at lunch
    await saveDay(ana, [skyr!, { ...chicken!, count: 2 }]);
    expect(Object.keys(await linked(ana)).sort()).toEqual(["jantar", "pequeno-almoco"]);
    // A food added from the catalog
    await addDayItem(
      t.db,
      ana,
      { meal: "jantar", foodId: "ovo", portionId: "ovo:ovo", count: 1 },
      FOOD_INDEX,
    );
    expect(Object.keys(await linked(ana))).toEqual(["pequeno-almoco"]);
    // Based on an older revision, nothing is written: the recipe stays too
    const stale = await saveDayItems(t.db, ana, [], FOOD_INDEX, { baseRevision: 1 });
    expect(stale.status).toBe("conflict");
    expect(Object.keys(await linked(ana))).toEqual(["pequeno-almoco"]);
  });

  it("o ecrã Refeições: a receita de cada refeição e uma só lista, a mais recente primeiro", async () => {
    const ana = await createUser(t.db);
    const rui = await createUser(t.db);
    await onboard(ana);
    await onboard(rui);
    for (const id of ["rcpBook001", "rcpBook002", "rcpBook003"]) await recipeWithIngredients(id);
    await recordRecipeHistory(t.db, ana, "rcpBook001", 1000);
    await setRecipeSaved(t.db, ana, "rcpBook002", true, 2000);
    await putRecipeInMeal(t.db, ana, "rcpBook003", "jantar", 3000);
    // Saving an old one brings it up
    await setRecipeSaved(t.db, ana, "rcpBook001", true, 4000);

    const profile = await loadProfile(t.db, ana);
    const book = await loadRecipeBook(t.db, ana, profile!);
    expect(book.recipes.map((r) => [r.id, r.saved])).toEqual([
      ["rcpBook001", true],
      ["rcpBook003", false],
      ["rcpBook002", true],
    ]);
    // The plate shows the food with the most protein
    expect(book.recipes[0]?.image).toBe(recipePlate([{ foodId: "peito-frango", grams: 300 }]));
    expect(Object.keys(book.meals)).toEqual(["jantar"]);
    expect(book.meals.jantar).toMatchObject({
      id: "rcpBook003",
      proteinPerServingG: 30,
      servings: 2,
      customTargetG: null,
      equipment: null,
    });
    expect(book.meals.jantar?.kcal).toBeGreaterThan(0);
    expect(await loadRecipeBook(t.db, rui, profile!)).toEqual({ meals: {}, recipes: [] });

    // Dinner is no longer one of their meals, or they stop eating chicken: it doesn't show there
    const without = await loadRecipeBook(t.db, ana, { ...profile!, meals: ["almoco"] });
    expect(without.meals).toEqual({});
    const vegetarian = await loadRecipeBook(t.db, ana, { ...profile!, diet: "vegetarian" });
    expect(vegetarian.meals).toEqual({});
    expect(vegetarian.recipes).toHaveLength(3);
  });

  it("exportar inclui as recentes, as guardadas e as receitas do dia; apagar a conta leva tudo", async () => {
    const id = await createUser(t.db);
    await onboard(id);
    await recipeWithIngredients("rcpExp0002");
    await recordRecipeHistory(t.db, id, "rcpExp0002");
    await setRecipeSaved(t.db, id, "rcpExp0002", true);
    await putRecipeInMeal(t.db, id, "rcpExp0002", "jantar");
    // A day marked with "Comi isto hoje" while the app had it
    await t.db.insert(dayLogs).values({
      userId: id,
      date: "2026-12-18",
      proteinG: 120,
      targetG: 150,
      itemsJson: JSON.stringify(items),
      createdAt: 1000,
    });
    const exported = await exportUserData(t.db, id);
    expect(exported.recentRecipes.map((r) => r.id)).toEqual(["rcpExp0002"]);
    expect(exported.mealRecipes).toEqual([{ meal: "jantar", recipeId: "rcpExp0002" }]);
    expect(exported.savedRecipes.map((r) => r.id)).toEqual(["rcpExp0002"]);
    expect(exported.dayLogs.map((l) => [l.date, l.items])).toEqual([["2026-12-18", items]]);

    await t.db.delete(user).where(eq(user.id, id));
    for (const [table, col] of [
      [userRecipes, userRecipes.userId],
      [mealRecipes, mealRecipes.userId],
      [dayLogs, dayLogs.userId],
    ] as const) {
      const [row] = await t.db.select({ n: count() }).from(table).where(eq(col, id));
      expect(row?.n).toBe(0);
    }
  });
});

describe("apagar um utilizador", () => {
  it("apaga em cascata perfil, dia, itens, receitas guardadas, sessões e contas; as receitas ficam", async () => {
    const id = await createUser(t.db);
    const other = await createUser(t.db);
    await onboard(id);
    await onboard(other);
    await saveDay(id, items);
    await saveDay(other, items);
    await insertRecipe("rcpCascade");
    await setRecipeSaved(t.db, id, "rcpCascade", true);
    await setRecipeSaved(t.db, other, "rcpCascade", true);
    await t.db.insert(session).values({
      id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      userId: id,
      expiresAt: new Date(Date.now() + 1e6),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await t.db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: "google-sub",
      providerId: "google",
      userId: id,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await t.db.delete(user).where(eq(user.id, id));

    const left = async (table: SQLiteTable, col: SQLiteColumn) =>
      (await t.db.select({ n: count() }).from(table).where(eq(col, id)))[0]?.n;
    expect(await left(profiles, profiles.userId)).toBe(0);
    expect(await left(dayPlans, dayPlans.userId)).toBe(0);
    expect(await left(savedRecipes, savedRecipes.userId)).toBe(0);
    expect(await left(session, session.userId)).toBe(0);
    expect(await left(account, account.userId)).toBe(0);
    const orphanItems = await t.d1
      .prepare(
        "SELECT count(*) AS n FROM plan_items WHERE plan_id NOT IN (SELECT id FROM day_plans)",
      )
      .first<{ n: number }>();
    expect(orphanItems?.n).toBe(0);
    // The other user and the recipe (ownerless) remain
    expect((await loadDay(t.db, other)).items).toHaveLength(2);
    expect(await isRecipeSaved(t.db, other, "rcpCascade")).toBe(true);
  });
});

describe("cron de limpeza", () => {
  it("apaga sessões expiradas e mantém as válidas", async () => {
    const id = await createUser(t.db);
    const expired = crypto.randomUUID();
    const valid = crypto.randomUUID();
    for (const [sid, expiresAt] of [
      [expired, Date.now() - 1000],
      [valid, Date.now() + 1e7],
    ] as const) {
      await t.db.insert(session).values({
        id: sid,
        token: sid,
        userId: id,
        expiresAt: new Date(expiresAt),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    await cleanUpExpiredRows(t.db);
    const ids = (
      await t.db.select({ id: session.id }).from(session).where(eq(session.userId, id))
    ).map((r) => r.id);
    expect(ids).toEqual([valid]);
  });
});
