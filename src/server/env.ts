import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { parseEnv, type AppEnv } from "@/lib/env";

/** Bindings for the current request (D1, rate limiting, assets). */
export function getBindings(): CloudflareEnv {
  return getCloudflareContext().env;
}

/** Variables validated with Zod (the Worker already refused to start if they were invalid). */
export function getEnv(): AppEnv {
  return parseEnv(getBindings());
}
