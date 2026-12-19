import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FOOD_INDEX } from "@/content/catalog";
import { DEMO_SESSION_MS, LEGACY_DEMO_USER_ID, isDemoUser } from "@/domain/demo";
import { session, user } from "@/server/db/auth-schema";
import { profiles } from "@/server/db/schema";
import { loadDay, saveDayItems } from "@/server/services/day";
import { createDemoSession, deleteExpiredDemos } from "@/server/services/demo";
import { createTestD1, createUser, type TestD1 } from "./d1";

let t: TestD1;
beforeAll(async () => {
  t = await createTestD1();
});
afterAll(async () => {
  await t?.dispose();
});

describe("contas demo", () => {
  it("cada visita tem a sua conta: perfil completo, dia que atinge a meta, sem dados de saúde", async () => {
    const now = 1_800_000_000_000;
    const { userId, token, expiresAt } = await createDemoSession(t.db, now);
    expect(isDemoUser(userId)).toBe(true);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(expiresAt.getTime()).toBe(now + DEMO_SESSION_MS);
    const [row] = await t.db.select().from(session).where(eq(session.token, token));
    expect(row).toMatchObject({ userId, ipAddress: null, userAgent: null });

    const day = await loadDay(t.db, userId);
    expect(day.profile).toMatchObject({ weightKg: null, allergies: [], healthConsentAt: null });
    expect(day.profile?.onboardedAt).not.toBeNull();
    expect(day.items.length).toBeGreaterThan(0);
  });

  it("duas visitas não se veem: mudar o dia de uma não toca no da outra", async () => {
    const a = await createDemoSession(t.db);
    const b = await createDemoSession(t.db);
    expect(a.userId).not.toBe(b.userId);
    const before = await loadDay(t.db, a.userId);
    await saveDayItems(t.db, a.userId, [], FOOD_INDEX, { baseRevision: before.revision });
    expect((await loadDay(t.db, a.userId)).items).toEqual([]);
    expect((await loadDay(t.db, b.userId)).items.length).toBeGreaterThan(0);
  });

  it("o cron apaga as demos acabadas (com tudo o que fizeram) e a conta partilhada antiga, nunca uma conta real", async () => {
    const now = 1_900_000_000_000;
    const old = await createDemoSession(t.db, now - DEMO_SESSION_MS - 1);
    const fresh = await createDemoSession(t.db, now);
    const real = await createUser(t.db);
    await t.db
      .insert(user)
      .values({
        id: LEGACY_DEMO_USER_ID,
        name: "Demo",
        email: "demo@example.test",
        emailVerified: true,
        createdAt: new Date(now),
        updatedAt: new Date(now),
      })
      .onConflictDoNothing();

    await deleteExpiredDemos(t.db, now);

    const ids = (await t.db.select({ id: user.id }).from(user)).map((r) => r.id);
    expect(ids).not.toContain(old.userId);
    expect(ids).not.toContain(LEGACY_DEMO_USER_ID);
    expect(ids).toContain(fresh.userId);
    expect(ids).toContain(real);
    expect(await t.db.select().from(profiles).where(eq(profiles.userId, old.userId))).toEqual([]);
    expect(await t.db.select().from(session).where(eq(session.token, old.token))).toEqual([]);
  });
});
