export class WriteRefused extends Error {
  constructor() {
    super("read_only");
    this.name = "WriteRefused";
  }
}

/** A single SELECT statement: no ";" (no second statement) and no CTEs (WITH … DELETE). */
const SELECT_ONLY = /^\s*select\b[^;]*$/i;

/**
 * The pages' D1 is read-only: `prepare` only accepts a SELECT, and `exec` (multiple free-text
 * statements), `dump` and `withSession` don't exist. `batch` only takes statements that already
 * went through `prepare`. The app uses the same database, so this is what guarantees the back
 * office pages never write; the actions use a separate connection (actions.ts).
 */
export function readOnlyD1(d1: D1Database): D1Database {
  return {
    prepare(query: string) {
      if (!SELECT_ONLY.test(query)) throw new WriteRefused();
      return d1.prepare(query);
    },
    batch(statements: D1PreparedStatement[]) {
      return d1.batch(statements);
    },
    exec() {
      throw new WriteRefused();
    },
    dump() {
      throw new WriteRefused();
    },
    withSession() {
      throw new WriteRefused();
    },
  } as unknown as D1Database;
}

/** A value that can be bound to a query (parameters never go into the SQL text). */
export type SqlValue = string | number | null;

/** Reads over the read-only D1: the SQL is always fixed and values go in as parameters. */
export interface AdminDb {
  all<T>(query: string, ...params: SqlValue[]): Promise<T[]>;
  first<T>(query: string, ...params: SqlValue[]): Promise<T | null>;
}

export function adminDb(d1: D1Database): AdminDb {
  const db = readOnlyD1(d1);
  return {
    async all<T>(query: string, ...params: SqlValue[]) {
      const { results } = await db
        .prepare(query)
        .bind(...params)
        .all<T>();
      return results;
    },
    first<T>(query: string, ...params: SqlValue[]) {
      return db
        .prepare(query)
        .bind(...params)
        .first<T>();
    },
  };
}

/**
 * An account or recipe ID (letters, digits, "-" and "_"): any other text never reaches the
 * database.
 */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

export function isId(value: string): boolean {
  return ID.test(value);
}

/** A JSON list of strings stored in a column (meals, foods, equipment). */
export function jsonStrings(text: string | null | undefined): string[] {
  if (!text) return [];
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}
