/**
 * The back office's only writes, each a POST with the form token (csrf.ts) and behind Access:
 * ending an account's sessions, deleting an account's health data and deleting an account. They use
 * the D1 as it comes from the binding (the pages read through the read-only D1, db.ts).
 */

/** Ends all the account's sessions: on the next request, the app asks to sign in again. */
export async function endSessions(d1: D1Database, userId: string): Promise<number> {
  const result = await d1.prepare("delete from session where user_id = ?").bind(userId).run();
  return result.meta.changes ?? 0;
}

/**
 * Deletes the account like the app's "Apagar conta" (Better Auth's deleteUser): the sessions, the
 * Google and Apple links and the account, in a single batch. The rest cascades through the foreign
 * keys (profile, days, day items, saved recipes, full-day jobs and marked days). Generated recipes stay (they have no owner).
 * Left out, with no way to link them to the person: the quota counters (HMAC with IP_HASH_SECRET,
 * which the back office doesn't have; the cron deletes them within 2 days) and revoking the Apple
 * tokens (encrypted with the Better Auth secret; only the app does it).
 */
export async function deleteAccount(d1: D1Database, userId: string): Promise<void> {
  await d1.batch([
    d1.prepare("delete from session where user_id = ?").bind(userId),
    d1.prepare("delete from account where user_id = ?").bind(userId),
    d1.prepare('delete from "user" where id = ?').bind(userId),
  ]);
}

/**
 * Deletes the health data at the person's request (GDPR, art. 9): weight, allergies and consent,
 * just like when the person removes them in the app's preferences, without deleting the account.
 * The daily goal stays where it was and becomes manual (it was calculated from the weight). Returns
 * whether there was data to delete.
 */
export async function removeHealthData(
  d1: D1Database,
  userId: string,
  now: number,
): Promise<boolean> {
  const result = await d1
    .prepare(
      `update profiles
      set weight_kg = null, allergies = '[]', health_consent_at = null, manual_target = 1,
        updated_at = ?
      where user_id = ? and (health_consent_at is not null or weight_kg is not null
        or json_array_length(case when json_valid(allergies) then allergies else '[]' end) > 0)`,
    )
    .bind(now, userId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
