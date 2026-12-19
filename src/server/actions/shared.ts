import "server-only";
import { countRequestOps } from "../services/request-ops";

// What the Server Actions share (account.ts, day.ts, demo.ts, recipes.ts). No "use server": this module is
// not an action, it only helps write them.

export type Result<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "unauthorized"
        | "invalid"
        | "liked_foods"
        | "no_profile"
        | "not_allowed"
        | "not_found"
        | "rate_limited"
        | "empty"
        | "stale";
    };

export const unauthorized = { ok: false, code: "unauthorized" } as const;
export const invalid = { ok: false, code: "invalid" } as const;

/**
 * Server Action with counters: `actions.rejected` when it returns a rejection (`ok: false`:
 * session, validation, ownership, missing profile) and `actions.error` when it throws (the
 * exception propagates as before). The result and arguments are unchanged.
 */
export function countedAction<Args extends unknown[], R extends { ok: boolean }>(
  action: (...args: Args) => Promise<R>,
): (...args: Args) => Promise<R> {
  return async (...args) => {
    let result: R;
    try {
      result = await action(...args);
    } catch (err) {
      countRequestOps({ "actions.error": 1 });
      throw err;
    }
    if (!result.ok) countRequestOps({ "actions.rejected": 1 });
    return result;
  };
}
