import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PlanItemInput } from "@/domain/contracts/plan";
import { totalProtein } from "@/domain/protein";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { user } from "@/server/db/auth-schema";
import { dayLogs } from "@/server/db/schema";
import { exportUserData } from "@/server/services/data-export";
import { loadDayState, saveDayItems } from "@/server/services/day";
import { loadDayLogs, logDay, unlogDay } from "@/server/services/day-log";
import { savePreferences } from "@/server/services/preferences";
import { createTestD1, createUser, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});

async function person(): Promise<string> {
  const id = await createUser(t.db);
  const result = await savePreferences(
    t.db,
    id,
    {
      weightKg: null,
      intensity: "moderada",
      manualTargetG: 120,
      meals: ["pequeno-almoco", "almoco", "jantar"],
      preWorkoutMeal: null,
      postWorkoutMeal: null,
      diet: "omnivore",
      allergies: [],
      likedFoods: ["skyr-natural", "peito-frango", "ovo", "atum-lata-natural", "arroz-branco"],
      equipment: ["stove"],
      cookMinutes: 20,
      healthConsent: false,
    },
    CATALOG,
    FOOD_INDEX,
  );
  if (!result.ok) throw new Error(result.code);
  return id;
}

const day: PlanItemInput[] = [
  { id: "a", meal: "pequeno-almoco", foodId: "ovo", portionId: "ovo:ovo", count: 2 },
  { id: "b", meal: "almoco", foodId: "peito-frango", portionId: "peito-frango:peito", count: 1 },
];

let anaId = "";

describe('"comi isto hoje"', () => {
  it("guarda o dia da D1 com a proteína calculada pela app; marcar outra vez substitui", async () => {
    const ana = await person();
    anaId = ana;
    const saved = await saveDayItems(t.db, ana, day, FOOD_INDEX, {
      baseRevision: (await loadDayState(t.db, ana)).revision,
    });
    if (saved.status !== "saved") throw new Error(saved.status);

    const first = await logDay(t.db, ana, "2026-12-18", saved.revision, FOOD_INDEX, 1);
    const stored = await loadDayState(t.db, ana);
    expect(first).toEqual({
      status: "ok",
      entry: {
        proteinG: Math.round(totalProtein(stored.items, FOOD_INDEX) * 10) / 10,
        targetG: 120,
      },
    });
    const again = await logDay(t.db, ana, "2026-12-18", saved.revision, FOOD_INDEX, 2);
    expect(again.status).toBe("ok");
    const rows = await t.db.select().from(dayLogs).where(eq(dayLogs.userId, ana));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.createdAt).toBe(2);
    expect(JSON.parse(rows[0]?.itemsJson ?? "[]")).toHaveLength(stored.items.length);
  });

  it("recusa sem perfil, com o dia vazio ou com uma revisão que não é a guardada", async () => {
    const noProfile = await createUser(t.db);
    expect(await logDay(t.db, noProfile, "2026-12-18", 0, FOOD_INDEX)).toEqual({
      status: "no_profile",
    });
    const vazio = await person();
    const { revision } = await loadDayState(t.db, vazio);
    await saveDayItems(t.db, vazio, [], FOOD_INDEX, { baseRevision: revision });
    const empty = await loadDayState(t.db, vazio);
    expect(await logDay(t.db, vazio, "2026-12-18", empty.revision, FOOD_INDEX)).toEqual({
      status: "empty",
    });
    expect(await logDay(t.db, anaId, "2026-12-18", 999, FOOD_INDEX)).toEqual({
      status: "stale",
    });
  });

  it("cada pessoa só vê e só desmarca as suas datas; apagar a conta apaga os registos", async () => {
    const rui = await person();
    const { revision } = await loadDayState(t.db, rui);
    const saved = await saveDayItems(t.db, rui, day, FOOD_INDEX, { baseRevision: revision });
    if (saved.status !== "saved") throw new Error(saved.status);
    await logDay(t.db, rui, "2026-12-17", saved.revision, FOOD_INDEX);
    await logDay(t.db, rui, "2026-12-18", saved.revision, FOOD_INDEX);

    const dates = ["2026-12-17", "2026-12-18"];
    expect(Object.keys(await loadDayLogs(t.db, anaId, dates))).toEqual(["2026-12-18"]);
    expect(Object.keys(await loadDayLogs(t.db, rui, dates)).sort()).toEqual(dates);
    expect(await loadDayLogs(t.db, rui, [])).toEqual({});

    // Ana unmarking the 18th touches only her own row
    await unlogDay(t.db, anaId, "2026-12-18");
    expect(await loadDayLogs(t.db, anaId, dates)).toEqual({});
    expect(Object.keys(await loadDayLogs(t.db, rui, dates))).toHaveLength(2);

    const exported = await exportUserData(t.db, rui);
    expect(exported.dayLogs.map((l) => l.date)).toEqual(dates);
    expect(exported.dayLogs[0]?.items).toHaveLength(2);

    await t.db.delete(user).where(eq(user.id, rui));
    expect(await t.db.select().from(dayLogs).where(eq(dayLogs.userId, rui))).toEqual([]);
  });
});
