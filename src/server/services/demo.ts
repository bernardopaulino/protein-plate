import { and, eq, like, lt, or } from "drizzle-orm";
import { CATALOG, FOOD_INDEX } from "@/content/catalog";
import {
  DEMO_SESSION_MS,
  DEMO_USER_PREFIX,
  LEGACY_DEMO_USER_ID,
  demoIdentity,
  demoPreferences,
} from "@/domain/demo";
import type { Db } from "../db/client-core";
import { session, user } from "../db/auth-schema";
import { savePreferences } from "./preferences";

/** The pantry stays out: the "Como de tudo" choice of the welcome form, without the staples. */
const DEMO_LIKED = CATALOG.filter((f) => f.role !== "pantry").map((f) => f.id);

const randomHex = (bytes: number) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/**
 * A new demo: its own account, set up through the same path as the welcome form, and a session on
 * it. Nothing is shared between visitors, so no one sees (or collides with) another one's day.
 */
export async function createDemoSession(
  db: Db,
  now = Date.now(),
): Promise<{ userId: string; token: string; expiresAt: Date }> {
  const { id, email } = demoIdentity(randomHex(12));
  await db.insert(user).values({
    id,
    name: "Demo",
    email,
    emailVerified: true,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });
  const saved = await savePreferences(
    db,
    id,
    demoPreferences(DEMO_LIKED),
    CATALOG,
    FOOD_INDEX,
    now,
  );
  if (!saved.ok) throw new Error(`demo preferences rejected: ${saved.code}`);

  const token = randomHex(32);
  const expiresAt = new Date(now + DEMO_SESSION_MS);
  // Like every session: no IP, no user agent
  await db.insert(session).values({
    id: crypto.randomUUID(),
    token,
    userId: id,
    expiresAt,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });
  return { userId: id, token, expiresAt };
}

/**
 * Deletes the demo accounts whose session is over (and the shared one of the first version):
 * everything they made goes with them (foreign keys cascade). Generated recipes have no owner and
 * stay, like any account's.
 */
export async function deleteExpiredDemos(db: Db, now = Date.now()): Promise<void> {
  await db
    .delete(user)
    .where(
      or(
        and(
          like(user.id, `${DEMO_USER_PREFIX}%`),
          lt(user.createdAt, new Date(now - DEMO_SESSION_MS)),
        ),
        eq(user.id, LEGACY_DEMO_USER_ID),
      ),
    );
}
