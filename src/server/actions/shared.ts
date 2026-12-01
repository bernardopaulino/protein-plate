import "server-only";
import { countRequestOps } from "../services/request-ops";

// O que as Server Actions partilham (account.ts, day.ts, recipes.ts). Sem "use server": este módulo
// não é uma action, só ajuda a escrevê-las.

export type Result<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: "unauthorized" | "invalid" | "liked_foods" | "no_profile" | "not_allowed" | "not_found";
    };

export const unauthorized = { ok: false, code: "unauthorized" } as const;
export const invalid = { ok: false, code: "invalid" } as const;

/**
 * Server Action com contadores: `actions.rejected` quando devolve uma recusa (`ok: false`: sessão,
 * validação, dono, perfil em falta) e `actions.error` quando lança uma exceção (que segue como
 * antes). O resultado e os argumentos não mudam.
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
