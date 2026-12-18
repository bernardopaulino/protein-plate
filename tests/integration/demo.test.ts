import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FOOD_INDEX } from "@/content/catalog";
import { DEMO_SESSION_MS, DEMO_USER_ID } from "@/domain/demo";
import { session } from "@/server/db/auth-schema";
import { profiles } from "@/server/db/schema";
import { loadDay, saveDayItems } from "@/server/services/day";
import { createDemoSession, resetDemo } from "@/server/services/demo";
import { createTestD1, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});

describe("conta demo", () => {
  it("a primeira sessão monta a conta: perfil completo, dia que atinge a meta, sem dados de saúde", async () => {
    const now = 1_800_000_000_000;
    const { token, expiresAt } = await createDemoSession(t.db, now);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(expiresAt.getTime()).toBe(now + DEMO_SESSION_MS);
    const [row] = await t.db.select().from(session).where(eq(session.token, token));
    expect(row).toMatchObject({ userId: DEMO_USER_ID, ipAddress: null, userAgent: null });

    const day = await loadDay(t.db, DEMO_USER_ID);
    expect(day.profile).toMatchObject({ weightKg: null, allergies: [], healthConsentAt: null });
    expect(day.profile?.onboardedAt).not.toBeNull();
    expect(day.items.length).toBeGreaterThan(0);
  });

  it("repor volta ao dia inicial e mantém as sessões abertas", async () => {
    const { token } = await createDemoSession(t.db);
    const before = await loadDay(t.db, DEMO_USER_ID);
    await saveDayItems(t.db, DEMO_USER_ID, [], FOOD_INDEX, { baseRevision: before.revision });
    expect((await loadDay(t.db, DEMO_USER_ID)).items).toEqual([]);

    await resetDemo(t.db);
    const after = await loadDay(t.db, DEMO_USER_ID);
    expect(after.items.length).toBeGreaterThan(0);
    expect(await t.db.select().from(session).where(eq(session.token, token))).toHaveLength(1);
    expect(
      await t.db.select().from(profiles).where(eq(profiles.userId, DEMO_USER_ID)),
    ).toHaveLength(1);
  });

  it("cada visita tem a sua sessão", async () => {
    const a = await createDemoSession(t.db);
    const b = await createDemoSession(t.db);
    expect(a.token).not.toBe(b.token);
  });
});
