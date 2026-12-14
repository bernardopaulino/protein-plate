import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { OpsCounts } from "@/domain/ops-metrics";
import { getDb } from "../db/client";
import { errorName, log } from "../log";
import { deferOps } from "./ops-counters";

/**
 * Counts within the current request (Route Handlers and Server Actions): adds in memory and writes
 * after the response with the request's waitUntil; without an ExecutionContext, writes now. Never
 * fails the request.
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
