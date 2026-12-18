import { eq } from "drizzle-orm";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import { DEMO_EMAIL, DEMO_SESSION_MS, DEMO_USER_ID, demoPreferences } from "@/domain/demo";
import type { Db } from "../db/client-core";
import { session, user } from "../db/auth-schema";
import { dayPlans, mealRecipes, profiles, savedRecipes, userRecipes } from "../db/schema";
import { savePreferences } from "./preferences";
import { loadProfile } from "./profile";

/** The pantry stays out: the "Como de tudo" choice of the welcome form, without the staples. */
const DEMO_LIKED = CATALOG.filter((f) => f.role !== "pantry").map((f) => f.id);

/**
 * Puts the demo account back to its starting point: the user row (if missing), then its profile,
 * day and recipe lists from scratch, through the same path as the welcome form. Its sessions stay,
 * so a visitor in the middle of the demo just sees the day reset.
 */
export async function resetDemo(db: Db, now = Date.now()): Promise<void> {
  await db
    .insert(user)
    .values({
      id: DEMO_USER_ID,
      name: "Demo",
      email: DEMO_EMAIL,
      emailVerified: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })
    .onConflictDoNothing();
  await db.batch([
    db.delete(dayPlans).where(eq(dayPlans.userId, DEMO_USER_ID)),
    db.delete(savedRecipes).where(eq(savedRecipes.userId, DEMO_USER_ID)),
    db.delete(userRecipes).where(eq(userRecipes.userId, DEMO_USER_ID)),
    db.delete(mealRecipes).where(eq(mealRecipes.userId, DEMO_USER_ID)),
    db.delete(profiles).where(eq(profiles.userId, DEMO_USER_ID)),
  ]);
  const saved = await savePreferences(
    db,
    DEMO_USER_ID,
    demoPreferences(DEMO_LIKED),
    CATALOG,
    FOOD_INDEX,
    now,
  );
  if (!saved.ok) throw new Error(`demo preferences rejected: ${saved.code}`);
}

/** A new session on the demo account (resetting it first if it has never been set up). */
export async function createDemoSession(
  db: Db,
  now = Date.now(),
): Promise<{ token: string; expiresAt: Date }> {
  const profile = await loadProfile(db, DEMO_USER_ID);
  if (!profile?.onboardedAt) await resetDemo(db, now);
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const expiresAt = new Date(now + DEMO_SESSION_MS);
  // Like every session: no IP, no user agent
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token,
    userId: DEMO_USER_ID,
    expiresAt,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });
  return { token, expiresAt };
}
