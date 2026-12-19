/**
 * The app's demo accounts ("Ver a app sem conta", one per visit, deleted by the app's cron after
 * two hours) are not people: they stay out of every count and list here. Same rule as the app's
 * `isDemoUser` (src/domain/demo.ts): ids starting with "demo-", plus the shared "demo" account of
 * the first version. Better Auth ids are alphanumeric, so no real account matches.
 */
export const isRealUserSql = (column: string) =>
  `(${column} not like 'demo-%' and ${column} <> 'demo')`;

/** The user table without demo accounts (only the columns the backoffice reads, never `*`). */
export const REAL_USERS = `(select id, name, email, created_at from "user" where ${isRealUserSql("id")})`;
