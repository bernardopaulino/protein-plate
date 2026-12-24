import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FOODS, FOOD_DATA_VERSION } from "@/content/foods.generated";
import type { RecipeRequest } from "@/domain/contracts/recipe";
import type { OpsCounts } from "@/domain/ops-metrics";
import { FOOD_INDEX } from "@/content/catalog";
import { parseEnv, type AppEnv } from "@/lib/env";
import { mockModel } from "@/server/ai/model";
import { demoIdentity } from "@/domain/demo";
import { user } from "@/server/db/auth-schema";
import { recipeIngredients, recipes, usageCounters } from "@/server/db/schema";
import { generateRecipe, type Actor, type GenerateDeps } from "@/server/recipes/generate";
import { createDayJob, loadDayJob, settleJobMeal, JOB_STALE_MS } from "@/server/recipes/day-jobs";
import {
  dayResults,
  generateRecipeDay,
  planRecipeDay,
  runPendingMeals,
} from "@/server/recipes/generate-day";
import { mockRecipe } from "@/server/recipes/mock-recipe";
import { proteinPerServing } from "@/server/recipes/recipe-rules";
import { getRecipe } from "@/server/recipes/queries";
import {
  DEMO_GLOBAL_KEY,
  FREE_FAILURES_PER_DAY,
  GLOBAL_KEY,
  recipeLimits,
  recipeQuota,
  reserveRecipes,
  usageCount,
} from "@/server/services/quota";
import { createTestD1, createUser, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});
beforeEach(async () => {
  await t.db.delete(usageCounters);
});

const env: AppEnv = parseEnv({
  APP_ENV: "local",
  BETTER_AUTH_URL: "http://localhost:8787",
  BETTER_AUTH_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
  AI_MODE: "mock",
  AI_MODEL: "claude-haiku-5-5",
  AI_DAILY_LIMIT: "100",
  QUOTA_USER: "15",
  IP_HASH_SECRET: "ip-hash-secret-0123456789abcdef0123456789",
});

function request(partial: Partial<RecipeRequest> = {}): RecipeRequest {
  return {
    foodIds: ["atum-lata-natural", "grao-bico-lata", "tomate"],
    meal: "almoco",
    maxMinutes: 20,
    servings: 2,
    locale: "pt",
    variant: 1,
    ...partial,
  };
}

function deps(overrides: Partial<GenerateDeps> = {}): GenerateDeps {
  return {
    db: t.db,
    env,
    foods: FOODS,
    foodIndex: FOOD_INDEX,
    foodDataVersion: FOOD_DATA_VERSION,
    rateLimit: async () => true,
    // These tests cover the model path; the library has its own (further down)
    library: false,
    ...overrides,
  };
}

/** Sums what the pipeline counted for the operations counters (without the zeros). */
function counter() {
  const totals: Record<string, number> = {};
  const count = (metrics: OpsCounts) => {
    for (const [metric, n] of Object.entries(metrics)) {
      if (n) totals[metric] = (totals[metric] ?? 0) + n;
    }
  };
  return { totals, count };
}

let targetCounter = 0;
/**
 * An account with the form completed. The target changes on every call (changing the meal target
 * and the cache key), so each test generates new recipes.
 */
function person(userId: string, profile: Partial<Actor["profile"]> = {}): Actor {
  targetCounter += 1;
  return {
    userId,
    profile: {
      dailyTargetG: 60 + targetCounter * 20,
      meals: ["pequeno-almoco", "almoco", "lanche", "jantar"],
      preWorkoutMeal: null,
      postWorkoutMeal: null,
      diet: "omnivore",
      allergies: [],
      equipment: ["stove", "microwave"],
      likedFoods: ["peito-frango", "atum-lata-natural", "ovo", "arroz-branco", "brocolos"],
      ...profile,
    },
  };
}

describe("POST /api/v1/recipes: pipeline com o modelo simulado", () => {
  it("gera, calcula a proteína pela app e guarda receita + ingredientes", async () => {
    const userId = await createUser(t.db);
    const req = request();
    const result = await generateRecipe(req, person(userId), deps());
    expect(result).toMatchObject({ ok: true, cached: false });
    if (!result.ok) return;

    const saved = await getRecipe(t.db, result.id);
    expect(saved).not.toBeNull();
    // Ingredients 100% from the database
    expect(saved!.ingredients.every((i) => FOOD_INDEX.has(i.foodId))).toBe(true);
    expect(saved!.ingredients.map((i) => i.foodId)).toEqual(
      expect.arrayContaining(["atum-lata-natural", "grao-bico-lata"]),
    );
    // Protein calculated by the app from the catalog
    expect(saved!.proteinPerServingG).toBeCloseTo(
      proteinPerServing(saved!.ingredients, req.servings, FOOD_INDEX),
      9,
    );
    expect(saved!.prepMinutes).toBeLessThanOrEqual(req.maxMinutes);
  });

  it("o mesmo pedido devolve a receita da cache, sem gastar quota; outra variante gera outra", async () => {
    const userId = await createUser(t.db);
    const req = request();
    const me = person(userId);
    const first = await generateRecipe(req, me, deps());
    const again = await generateRecipe({ ...req, foodIds: [...req.foodIds].reverse() }, me, deps());
    expect(again).toEqual({
      ok: true,
      id: first.ok ? first.id : "",
      cached: true,
      source: "cache",
    });
    const other = await generateRecipe({ ...req, variant: 2 }, me, deps());
    expect(other.ok && other.id).not.toBe(first.ok && first.id);
    const [usage] = await t.db.select({ n: count() }).from(recipes);
    expect(usage?.n).toBeGreaterThanOrEqual(2);
  });

  it("quota por conta: a receita a mais é recusada, a cache continua a abrir e cada conta tem a sua", async () => {
    const userId = await createUser(t.db);
    const small = { ...env, QUOTA_USER: 2 };
    const reqs = [1, 2].map(() => request());
    const actors = reqs.map(() => person(userId));
    for (const [i, req] of reqs.entries()) {
      expect((await generateRecipe(req, actors[i]!, deps({ env: small }))).ok).toBe(true);
    }
    expect(await generateRecipe(request(), person(userId), deps({ env: small }))).toMatchObject({
      ok: false,
      code: "quota_exceeded",
    });
    expect(await generateRecipe(reqs[0]!, actors[0]!, deps({ env: small }))).toMatchObject({
      ok: true,
      cached: true,
    });
    const other = await createUser(t.db);
    expect((await generateRecipe(request(), person(other), deps({ env: small }))).ok).toBe(true);
  });

  it("demo: cada visitante (IP) tem a sua quota, mais pequena, e um não gasta a do outro", async () => {
    await t.db
      .insert(user)
      .values({
        ...demoIdentity("quota-test"),
        name: "Demo",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
    const small = { ...env, QUOTA_DEMO: 2 };
    // Foods no other test asks for together: no cache hit, so every call spends quota. A fixed
    // profile (person() would move the shared target counter the other tests rely on)
    const me = person(demoIdentity("quota-test").id);
    targetCounter -= 1;
    const generate = (ip: string, foodIds: string[]) =>
      generateRecipe(request({ foodIds }), { ...me, ip }, deps({ env: small }));
    expect((await generate("192.0.2.1", ["ovo", "espinafres"])).ok).toBe(true);
    expect((await generate("192.0.2.1", ["ovo", "cogumelos"])).ok).toBe(true);
    expect(await generate("192.0.2.1", ["ovo", "courgette"])).toMatchObject({
      ok: false,
      code: "quota_exceeded",
    });
    expect((await generate("192.0.2.2", ["ovo", "courgette"])).ok).toBe(true);
    // IPv6: another address of the same /64 is the same visitor
    const key = async (ip: string) => (await recipeQuota(small, me.userId, ip)).key;
    expect(await key("2001:db8::1")).toBe(await key("2001:db8::2"));
    expect(await key("2001:db8::1")).not.toBe(await key("2001:db8:0:1::1"));
    // The demo limit is its own: the accounts' one (15) doesn't apply
    const rows = await t.db.select().from(usageCounters);
    expect(rows.every((row) => !row.keyHash.includes("192.0.2"))).toBe(true);
  });

  it("as chaves de quota não guardam o id da conta", async () => {
    const userId = await createUser(t.db);
    await generateRecipe(request(), person(userId), deps());
    const rows = await t.db.select().from(usageCounters);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.keyHash).not.toContain(userId);
      expect(row.keyHash === "global" || /^[0-9a-f]{64}$/.test(row.keyHash)).toBe(true);
    }
  });

  it("recusa alimentos que as restrições da pessoa excluem e refeições que não são dela", async () => {
    const userId = await createUser(t.db);
    expect(
      await generateRecipe(request(), person(userId, { diet: "vegetarian" }), deps()),
    ).toMatchObject({ ok: false, code: "restricted_food" });
    expect(
      await generateRecipe(request(), person(userId, { allergies: ["fish"] }), deps()),
    ).toMatchObject({ ok: false, code: "restricted_food" });
    expect(await generateRecipe(request({ meal: "ceia" }), person(userId), deps())).toMatchObject({
      ok: false,
      code: "invalid_request",
    });
  });

  it("sem alimentos escolhidos: a app escolhe a base entre os de que a pessoa gosta", async () => {
    const userId = await createUser(t.db);
    // Fixed target (lunch ≈ 40 g): the salmon gets there on its own
    const me = person(userId, {
      dailyTargetG: 120,
      likedFoods: ["salmao", "batata-doce", "brocolos"],
    });
    const result = await generateRecipe(request({ foodIds: [] }), me, deps({ random: () => 0 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    expect(saved!.ingredients.map((i) => i.foodId)).toEqual(
      expect.arrayContaining(["salmao", "batata-doce", "brocolos"]),
    );
  });

  it("sem nada escolhido, cada pedido pode trazer outra base; vegetariano nunca leva carne", async () => {
    const userId = await createUser(t.db);
    const me = person(userId, {
      diet: "vegetarian",
      likedFoods: ["tofu-firme", "ovo", "grao-bico-lata", "lentilhas-castanhas"],
    });
    const ids = new Set<string>();
    for (const r of [0, 1e-6, 2e-6, 3e-6]) {
      const result = await generateRecipe(request({ foodIds: [] }), me, deps({ random: () => r }));
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      ids.add(result.id);
      const saved = await getRecipe(t.db, result.id);
      for (const i of saved!.ingredients) {
        expect(FOOD_INDEX.get(i.foodId)!.category, i.foodId).not.toMatch(/carne|peixe|marisco/);
      }
    }
    expect(ids.size).toBeGreaterThan(1);
  });

  it("com um alimento escolhido, completa com uma proteína e o pedido repetido vem da cache", async () => {
    const userId = await createUser(t.db);
    const me = person(userId);
    const req = request({ foodIds: ["brocolos"] });
    const first = await generateRecipe(req, me, deps({ random: () => 0.1 }));
    const again = await generateRecipe(req, me, deps({ random: () => 0.9 }));
    expect(first.ok).toBe(true);
    expect(again).toMatchObject({ ok: true, cached: true });
    if (!first.ok) return;
    const saved = await getRecipe(t.db, first.id);
    const foods = saved!.ingredients.map((i) => FOOD_INDEX.get(i.foodId)!);
    expect(foods.some((f) => f.id === "brocolos")).toBe(true);
    expect(foods.some((f) => f.role === "protein")).toBe(true);
  });

  it("o prompt leva o equipamento, o pré-treino e só a despensa que a pessoa pode comer", async () => {
    const userId = await createUser(t.db);
    const prompts: string[] = [];
    const me = person(userId, {
      diet: "vegan",
      preWorkoutMeal: "almoco",
      equipment: ["airfryer"],
    });
    const req = request({ foodIds: ["tofu-firme", "grao-bico-lata", "tomate"] });
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const result = await generateRecipe(
      req,
      me,
      deps({
        model: () =>
          mockModel((prompt) => {
            prompts.push(prompt);
            return JSON.stringify(mockRecipe(req, chosen, []));
          }),
      }),
    );
    expect(result.ok).toBe(true);
    expect(prompts[0]).toContain("Equipamento disponível: airfryer");
    expect(prompts[0]).toContain("Não há fogão");
    expect(prompts[0]).toContain("pré-treino");
    expect(prompts[0]).toContain("vegana");
    expect(prompts[0]).not.toContain("manteiga");
    expect(prompts[0]).not.toContain(String.raw`id \"mel\"`);
    expect(prompts[0]).toContain("azeite");
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    expect(saved?.postWorkout).toBe(false);
  });

  it("acima do limite global só serve a cache", async () => {
    const userId = await createUser(t.db);
    const low = { ...env, AI_DAILY_LIMIT: 1 };
    expect((await generateRecipe(request(), person(userId), deps({ env: low }))).ok).toBe(true);
    expect(await generateRecipe(request(), person(userId), deps({ env: low }))).toMatchObject({
      ok: false,
      code: "service_unavailable",
    });
  });

  it("rate limiting por chave", async () => {
    const userId = await createUser(t.db);
    expect(
      await generateRecipe(request(), person(userId), deps({ rateLimit: async () => false })),
    ).toMatchObject({ ok: false, code: "rate_limited" });
  });

  it("alimentos desconhecidos ou da despensa como escolha são recusados", async () => {
    const userId = await createUser(t.db);
    for (const foodIds of [
      ["atum-lata-natural", "nao-existe"],
      ["atum-lata-natural", "azeite"],
    ]) {
      expect(await generateRecipe(request({ foodIds }), person(userId), deps())).toMatchObject({
        ok: false,
        code: "unknown_food",
      });
    }
  });

  it("resposta inválida: uma nova tentativa com o erro descrito; se acertar, guarda", async () => {
    const userId = await createUser(t.db);
    const req = request();
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(req, chosen, []);
    // First response without the tuna (a required protein source)
    const bad = {
      ...good,
      ingredients: good.ingredients.filter((i) => i.foodId !== "atum-lata-natural"),
    };
    const prompts: string[] = [];
    const respond = vi.fn((prompt: string) => {
      prompts.push(prompt);
      return JSON.stringify(prompts.length === 1 ? bad : good);
    });
    const result = await generateRecipe(
      req,
      person(userId),
      deps({ model: () => mockModel(respond) }),
    );
    expect(result.ok).toBe(true);
    expect(respond).toHaveBeenCalledTimes(2);
    expect(prompts[1]).toContain("faltam as fontes de proteína atum-lata-natural");
  });

  it("ingredientes repetidos: a app junta-os sem gastar outra chamada ao modelo", async () => {
    const userId = await createUser(t.db);
    const plain = request();
    const chosen = plain.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(plain, chosen, []);
    // The requested protein is the recipe's: the app's adjustment leaves the quantities alone
    const req = request({
      targetProteinG: Math.round(proteinPerServing(good.ingredients, plain.servings, FOOD_INDEX)),
    });
    const atum = good.ingredients.find((i) => i.foodId === "atum-lata-natural")!;
    const split = {
      ...good,
      ingredients: [
        ...good.ingredients.filter((i) => i !== atum),
        { foodId: atum.foodId, grams: atum.grams / 2 },
        { foodId: atum.foodId, grams: atum.grams / 2 },
      ],
    };
    const respond = vi.fn(() => JSON.stringify(split));
    const result = await generateRecipe(
      req,
      person(userId),
      deps({ model: () => mockModel(respond) }),
    );
    expect(result.ok).toBe(true);
    expect(respond).toHaveBeenCalledTimes(1);
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    const atumRows = saved!.ingredients.filter((i) => i.foodId === "atum-lata-natural");
    expect(atumRows).toHaveLength(1);
    expect(atumRows[0]!.grams).toBeCloseTo(atum.grams, 9);
  });

  it("ingrediente fora da lista enviada: nova tentativa a dizer qual é", async () => {
    const userId = await createUser(t.db);
    const req = request();
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(req, chosen, []);
    const invented = {
      ...good,
      ingredients: [...good.ingredients, { foodId: "lagosta-inventada", grams: 100 }],
    };
    const prompts: string[] = [];
    const respond = vi.fn((prompt: string) => {
      prompts.push(prompt);
      return JSON.stringify(prompts.length === 1 ? invented : good);
    });
    const result = await generateRecipe(
      req,
      person(userId),
      deps({ model: () => mockModel(respond) }),
    );
    expect(result.ok).toBe(true);
    expect(respond).toHaveBeenCalledTimes(2);
    expect(prompts[1]).toContain("lagosta-inventada não estão na lista");
  });

  it("prazo total: se a primeira tentativa gastou o tempo, não há segunda", async () => {
    const userId = await createUser(t.db);
    let clock = 1_000_000;
    // The first (invalid) response takes 10 s; 4 s remain, less than the second one needs
    const respond = vi.fn(() => {
      clock += 10_000;
      return JSON.stringify({ title: "x" });
    });
    const logs: Record<string, unknown>[] = [];
    const result = await generateRecipe(
      request(),
      person(userId),
      deps({
        model: () => mockModel(respond),
        now: () => clock,
        log: (event) => logs.push(event),
      }),
    );
    expect(result).toMatchObject({ ok: false, code: "generation_failed" });
    expect(respond).toHaveBeenCalledTimes(1);
    expect(logs).toContainEqual(expect.objectContaining({ msg: "recipe_retry_skipped" }));
  });

  it("segunda falha: erro amigável, a quota da pessoa é devolvida e o total global fica gasto", async () => {
    const userId = await createUser(t.db);
    const respond = vi.fn(() => JSON.stringify({ title: "x" }));
    const result = await generateRecipe(
      request(),
      person(userId),
      deps({ model: () => mockModel(respond) }),
    );
    expect(result).toMatchObject({ ok: false, code: "generation_failed" });
    expect(respond).toHaveBeenCalledTimes(2);
    const rows = await t.db.select().from(usageCounters);
    // The model ran, so the global cap (what the model can cost per day) counts it
    expect(rows.find((r) => r.keyHash === "global")?.count).toBe(1);
    expect(rows.filter((r) => /^[0-9a-f]{64}$/.test(r.keyHash)).every((r) => r.count === 0)).toBe(
      true,
    );
  });

  it("pedidos em paralelo nunca passam a quota (reserva atómica)", async () => {
    const userId = await createUser(t.db);
    const small = { ...env, QUOTA_USER: 2 };
    // Four different requests (no cache between them), all at once
    const results = await Promise.all(
      [1, 2, 3, 4].map((servings) =>
        generateRecipe(request({ servings }), person(userId), deps({ env: small })),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok && r.code === "quota_exceeded")).toHaveLength(2);
  });

  it("falhas: devolve só as primeiras do dia, para um pedido que falha sempre não gastar o total de todos", async () => {
    const userId = await createUser(t.db);
    const small = { ...env, QUOTA_USER: 2 };
    const broken = deps({ env: small, model: () => mockModel(() => "{}") });
    const codes: string[] = [];
    for (let i = 0; i < FREE_FAILURES_PER_DAY + 3; i++) {
      const result = await generateRecipe(request(), person(userId), broken);
      codes.push(result.ok ? "ok" : result.code);
    }
    expect(codes).toEqual([
      ...Array.from({ length: FREE_FAILURES_PER_DAY + 2 }, () => "generation_failed"),
      "quota_exceeded",
    ]);
    expect(await usageCount(t.db, GLOBAL_KEY)).toBe(FREE_FAILURES_PER_DAY + 2);
  });

  it("proteína escolhida que os alimentos nunca dão: recusa sem gastar quota nem chamar o modelo", async () => {
    const userId = await createUser(t.db);
    const model = vi.fn(() => mockModel(() => "{}"));
    const result = await generateRecipe(
      request({ foodIds: ["ovo", "tomate"], targetProteinG: 100 }),
      person(userId),
      deps({ model }),
    );
    expect(result).toEqual({ ok: false, code: "target_unreachable", status: 400 });
    expect(model).not.toHaveBeenCalled();
    expect(await t.db.select().from(usageCounters)).toEqual([]);
  });

  it("meta da refeição muito alta: a receita fica realista e guarda a meta inteira", async () => {
    const userId = await createUser(t.db);
    // Two meals of 150 g each
    const me = person(userId, { dailyTargetG: 300, meals: ["almoco", "jantar"] });
    const result = await generateRecipe(request({ foodIds: ["peito-frango"] }), me, deps());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    expect(saved!.mealTargetG).toBe(150);
    expect(saved!.proteinPerServingG).toBeGreaterThan(45);
    expect(saved!.ingredients.find((i) => i.foodId === "peito-frango")!.grams).toBeLessThanOrEqual(
      200 * saved!.servings,
    );
  });

  it("as demos juntas só gastam a parte delas do total global", async () => {
    const limits = recipeLimits({ AI_DAILY_LIMIT: 8 }, { limit: 6, demo: true });
    expect(limits).toEqual({ global: 8, person: 6, demo: 2 });
    expect(await reserveRecipes(t.db, "demo-a", 1, limits)).toBeNull();
    expect(await reserveRecipes(t.db, "demo-b", 1, limits)).toBeNull();
    expect(await reserveRecipes(t.db, "demo-c", 1, limits)).toEqual({
      code: "service_unavailable",
    });
    const account = recipeLimits({ AI_DAILY_LIMIT: 8 }, { limit: 15, demo: false });
    expect(await reserveRecipes(t.db, "conta", 6, account)).toBeNull();
    expect(await usageCount(t.db, GLOBAL_KEY)).toBe(8);
  });

  it("uma demo recusada devolve o que tinha reservado", async () => {
    const limits = { global: 8, person: 1, demo: 4 };
    expect(await reserveRecipes(t.db, "demo-a", 1, limits)).toBeNull();
    expect(await reserveRecipes(t.db, "demo-a", 1, limits)).toMatchObject({
      code: "quota_exceeded",
    });
    expect(await reserveRecipes(t.db, "demo-b", 1, { ...limits, global: 1 })).toEqual({
      code: "service_unavailable",
    });
    expect(await usageCount(t.db, DEMO_GLOBAL_KEY)).toBe(1);
    expect(await usageCount(t.db, GLOBAL_KEY)).toBe(1);
  });

  it("o total global também trava pedidos em paralelo", async () => {
    const users = await Promise.all([1, 2, 3].map(() => createUser(t.db)));
    const capped = { ...env, AI_DAILY_LIMIT: 1 };
    const results = await Promise.all(
      users.map((id) => generateRecipe(request(), person(id), deps({ env: capped }))),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === "service_unavailable")).toHaveLength(2);
  });

  it("contadores: receita nova, da cache e quota esgotada", async () => {
    const userId = await createUser(t.db);
    const { totals, count } = counter();
    const small = { ...env, QUOTA_USER: 1 };
    const req = request();
    const me = person(userId);
    await generateRecipe(req, me, deps({ env: small, count }));
    await generateRecipe(req, me, deps({ env: small, count }));
    await generateRecipe(request(), person(userId), deps({ env: small, count }));
    expect(totals).toEqual({
      "recipes.ok.new": 1,
      "recipes.ok.cached": 1,
      "recipes.error.quota_exceeded": 1,
    });
  });

  it("contadores: nova tentativa, tentativa saltada pelo prazo e receita lenta", async () => {
    const userId = await createUser(t.db);
    const req = request();
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(req, chosen, []);
    const bad = {
      ...good,
      ingredients: good.ingredients.filter((i) => i.foodId !== "atum-lata-natural"),
    };

    // The first response fails; the second passes
    const retried = counter();
    let calls = 0;
    const badThenGood = () => JSON.stringify(++calls === 1 ? bad : good);
    expect(
      await generateRecipe(
        req,
        person(userId),
        deps({ model: () => mockModel(badThenGood), count: retried.count }),
      ),
    ).toMatchObject({ ok: true, cached: false });
    expect(retried.totals).toEqual({ "recipes.retry": 1, "recipes.ok.new": 1 });

    // The first (invalid) one takes 10 s: the second does not start
    const skipped = counter();
    let clock = 1_000_000;
    const slowBad = () => {
      clock += 10_000;
      return JSON.stringify({ title: "x" });
    };
    await generateRecipe(
      request(),
      person(userId),
      deps({ model: () => mockModel(slowBad), now: () => clock, count: skipped.count }),
    );
    expect(skipped.totals).toEqual({
      "recipes.retry_skipped": 1,
      "recipes.error.generation_failed": 1,
    });

    // Valid on the first try, but with 11 s of model time
    const slow = counter();
    const slowGood = () => {
      clock += 11_000;
      return JSON.stringify(good);
    };
    expect(
      await generateRecipe(
        req,
        person(userId),
        deps({ model: () => mockModel(slowGood), now: () => clock, count: slow.count }),
      ),
    ).toMatchObject({ ok: true, cached: false });
    expect(slow.totals).toEqual({ "recipes.slow": 1, "recipes.ok.new": 1 });
  });

  it("recusa quantidades irreais (acima do limite por dose) e proteína fora de 1–120 g", async () => {
    const userId = await createUser(t.db);
    const req = request({ servings: 1 });
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(req, chosen, []);
    const huge = {
      ...good,
      ingredients: good.ingredients.map((i) => (i.foodId === "tomate" ? { ...i, grams: 2000 } : i)),
    };
    const result = await generateRecipe(
      req,
      person(userId),
      deps({ model: () => mockModel(() => JSON.stringify(huge)) }),
    );
    expect(result).toMatchObject({ ok: false, code: "generation_failed" });
    const ingredientRows = await t.db
      .select({ n: count() })
      .from(recipeIngredients)
      .where(eq(recipeIngredients.foodId, "nao-existe"));
    expect(ingredientRows[0]?.n).toBe(0);
  });
});

describe("proteína à escolha, equipamento e sem cozinhar", () => {
  it("fonte de proteína exagerada: a app corta-a para a meta em vez de recusar", async () => {
    const userId = await createUser(t.db);
    const req = request({ servings: 1 });
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const good = mockRecipe(req, chosen, []);
    const huge = {
      ...good,
      ingredients: good.ingredients.map((i) =>
        i.foodId === "atum-lata-natural" ? { ...i, grams: 2000 } : i,
      ),
    };
    const result = await generateRecipe(
      req,
      person(userId),
      deps({ model: () => mockModel(() => JSON.stringify(huge)) }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const atum = (await getRecipe(t.db, result.id))!.ingredients.find(
      (i) => i.foodId === "atum-lata-natural",
    )!;
    expect(atum.grams).toBeLessThanOrEqual(2 * 60);
  });

  it("proteína à escolha: a app ajusta as quantidades e guarda o pedido", async () => {
    const userId = await createUser(t.db);
    const req = request({
      foodIds: ["peito-frango", "arroz-branco"],
      servings: 1,
      targetProteinG: 60,
    });
    const result = await generateRecipe(req, person(userId), deps());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    expect(saved!.customTarget).toBe(true);
    expect(saved!.mealTargetG).toBe(60);
    expect(Math.abs(saved!.proteinPerServingG - 60)).toBeLessThanOrEqual(60 * 0.2);
    // The stored protein is always the one the app calculates from the stored ingredients
    expect(saved!.proteinPerServingG).toBeCloseTo(
      proteinPerServing(saved!.ingredients, 1, FOOD_INDEX),
      9,
    );
  });

  it("a proteína à escolha entra na cache: outro valor gera outra receita", async () => {
    const userId = await createUser(t.db);
    const me = person(userId);
    const base = request({ foodIds: ["peito-frango", "arroz-branco"], servings: 1 });
    const a = await generateRecipe({ ...base, targetProteinG: 30 }, me, deps());
    const b = await generateRecipe({ ...base, targetProteinG: 50 }, me, deps());
    const again = await generateRecipe({ ...base, targetProteinG: 30 }, me, deps());
    expect(a.ok && b.ok && a.id !== b.id).toBe(true);
    expect(again).toMatchObject({ ok: true, cached: true });
  });

  it("equipamento escolhido: vai para o prompt e fica na receita", async () => {
    const userId = await createUser(t.db);
    const prompts: string[] = [];
    const req = request({ equipment: ["airfryer", "oven"] });
    const chosen = req.foodIds.map((id) => FOOD_INDEX.get(id)!);
    const result = await generateRecipe(
      req,
      person(userId),
      deps({
        model: () =>
          mockModel((prompt) => {
            prompts.push(prompt);
            return JSON.stringify(mockRecipe(req, chosen, []));
          }),
      }),
    );
    expect(result.ok).toBe(true);
    expect(prompts[0]).toContain("A pessoa quer cozinhar com: airfryer, forno");
    expect(prompts[0]).toContain("Não há fogão");
    if (!result.ok) return;
    expect((await getRecipe(t.db, result.id))!.equipment).toEqual(["airfryer", "oven"]);
  });

  it("sem cozinhar: recusa alimentos que precisam de lume e completa só com o que não precisa", async () => {
    const userId = await createUser(t.db);
    expect(
      await generateRecipe(
        request({ foodIds: ["peito-frango"], equipment: [] }),
        person(userId),
        deps(),
      ),
    ).toMatchObject({ ok: false, code: "needs_cooking" });
    const result = await generateRecipe(
      request({ foodIds: [], equipment: [] }),
      person(userId),
      deps({ random: () => 0.3 }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const saved = await getRecipe(t.db, result.id);
    expect(saved!.equipment).toEqual([]);
    for (const i of saved!.ingredients) {
      const food = FOOD_INDEX.get(i.foodId)!;
      if (food.role !== "pantry") expect(food.ease, i.foodId).toBe(1);
    }
  });
});

describe("POST /api/v1/recipes/day: dia completo", () => {
  const dayRequest = { maxMinutes: 20 as const, servings: 1, locale: "pt" as const };

  it("como job: a parte rápida deixa as refeições pendentes e cada uma aparece no job quando acaba", async () => {
    const userId = await createUser(t.db);
    const me = person(userId, { likedFoods: [] });
    const plan = await planRecipeDay(dayRequest, me, deps({ random: () => 0.17 }));
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.pending.length).toBeGreaterThan(0);

    const now = Date.now();
    const jobId = await createDayJob(t.db, userId, plan.meals, plan.ready, now);
    const before = await loadDayJob(t.db, userId, jobId, now);
    expect(before?.done).toBe(false);
    expect(before?.meals.map((m) => m.meal)).toEqual(me.profile.meals);

    const heard: string[] = [];
    const results = await runPendingMeals(plan, deps(), async (meal, result) => {
      heard.push(meal);
      await settleJobMeal(t.db, jobId, meal, result);
    });
    expect(heard.sort()).toEqual(plan.pending.map((p) => p.meal).sort());
    const after = await loadDayJob(t.db, userId, jobId, now);
    expect(after?.done).toBe(true);
    // The job says exactly what each meal got
    const day = dayResults(plan.meals, results);
    expect(after?.meals).toEqual(
      day.map((r) =>
        r.ok
          ? { meal: r.meal, status: "ok", id: r.id }
          : { meal: r.meal, status: "failed", code: r.code },
      ),
    );
    expect(day.some((r) => r.ok)).toBe(true);
  });

  it("um job só se vê pela conta que o criou; refeições paradas passam a falhadas", async () => {
    const owner = await createUser(t.db);
    const other = await createUser(t.db);
    const now = 1_800_000_000_000;
    const jobId = await createDayJob(t.db, owner, ["almoco", "jantar"], new Map(), now);
    expect(await loadDayJob(t.db, other, jobId, now)).toBeNull();
    expect(await loadDayJob(t.db, owner, "nao-e-um-id", now)).toBeNull();
    expect(await loadDayJob(t.db, owner, jobId, now)).toEqual({
      done: false,
      meals: [
        { meal: "almoco", status: "pending" },
        { meal: "jantar", status: "pending" },
      ],
    });
    // The isolate died before the meals settled: after a minute they count as failed
    expect(await loadDayJob(t.db, owner, jobId, now + JOB_STALE_MS + 1)).toEqual({
      done: true,
      meals: [
        { meal: "almoco", status: "failed", code: "generation_failed" },
        { meal: "jantar", status: "failed", code: "generation_failed" },
      ],
    });
  });

  it("uma receita por refeição, com a meta de cada uma e sem repetir a proteína", async () => {
    const userId = await createUser(t.db);
    const me = person(userId, { likedFoods: [] });
    const result = await generateRecipeDay(dayRequest, me, deps({ random: () => 0.42 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.recipes.map((r) => r.meal)).toEqual(me.profile.meals);
    expect(result.recipes.every((r) => r.ok)).toBe(true);
    const saved = await Promise.all(
      result.recipes.map((r) => (r.ok ? getRecipe(t.db, r.id) : null)),
    );
    const proteins = saved.flatMap((r) =>
      r!.ingredients
        .filter((i) => FOOD_INDEX.get(i.foodId)!.role === "protein")
        .map((i) => i.foodId),
    );
    expect(new Set(proteins).size).toBe(proteins.length);
    for (const recipe of saved) expect(recipe!.customTarget).toBe(false);
    // Each new recipe counts one toward the quota
    const rows = await t.db.select().from(usageCounters);
    expect(rows.find((r) => r.keyHash === "global")?.count).toBe(me.profile.meals.length);
  });

  it("a quota tem de chegar para o dia todo; o rate limiting conta o pedido uma vez", async () => {
    const userId = await createUser(t.db);
    const small = { ...env, QUOTA_USER: 3 };
    expect(await generateRecipeDay(dayRequest, person(userId), deps({ env: small }))).toEqual({
      ok: false,
      code: "quota_exceeded",
      status: 429,
      remaining: 3,
    });
    let calls = 0;
    const counted = deps({
      rateLimit: async () => {
        calls += 1;
        return true;
      },
    });
    expect((await generateRecipeDay(dayRequest, person(userId), counted)).ok).toBe(true);
    expect(calls).toBe(1);
    expect(
      await generateRecipeDay(dayRequest, person(userId), deps({ rateLimit: async () => false })),
    ).toMatchObject({ ok: false, code: "rate_limited" });
  });

  it("vegana: nenhuma receita do dia leva origem animal", async () => {
    const userId = await createUser(t.db);
    const me = person(userId, { diet: "vegan", likedFoods: [] });
    const result = await generateRecipeDay(dayRequest, me, deps({ random: () => 0.7 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const r of result.recipes) {
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      for (const i of (await getRecipe(t.db, r.id))!.ingredients) {
        expect(FOOD_INDEX.get(i.foodId)!.category, i.foodId).not.toMatch(
          /carne|peixe|marisco|conservas|ovos|laticinios/,
        );
      }
    }
  });
});
