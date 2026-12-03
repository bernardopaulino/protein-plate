import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { OpsCounts } from "@/domain/ops-metrics";
import { getDb } from "../db/client";
import { errorName, log } from "../log";
import { deferOps } from "./ops-counters";

/**
 * Conta no pedido atual (Route Handlers e Server Actions): soma em memória e grava depois da
 * resposta com o waitUntil do pedido; sem ExecutionContext, grava já. Nunca falha o pedido.
 */
export function countRequestOps(metrics: OpsCounts): void {
  try {
    const { ctx } = getCloudflareContext();
    const waitUntil =
      typeof ctx?.waitUntil === "function"
        ? (promise: Promise<unknown>) => ctx.waitUntil(promise)
        : undefined;
    deferOps({ db: getDb(), waitUntil }, metrics);
  } catch (err) {
    log({ level: "error", msg: "ops_counters_failed", name: errorName(err) });
  }
}
