import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as authSchema from "./auth-schema";
import * as appSchema from "./schema";

export const schema = { ...appSchema, ...authSchema };
export type Db = DrizzleD1Database<typeof schema>;

/** Drizzle client from a D1 binding (the request, the cron and the tests). */
export function createDb(d1: D1Database): Db {
  return drizzle(d1, { schema });
}
