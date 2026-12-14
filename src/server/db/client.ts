import "server-only";
import { cache } from "react";
import { getBindings } from "../env";
import { createDb, type Db } from "./client-core";

export type { Db } from "./client-core";

/** Per-request client, never global (the request's D1 comes from the Cloudflare context). */
export const getDb = cache((): Db => createDb(getBindings().DB));
