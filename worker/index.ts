/**
 * Our own Worker (OpenNext custom worker): validates the variables before serving any dynamic
 * request and runs the hourly cleanup and the demo reset (cron in wrangler.jsonc).
 */
// The file only exists after the OpenNext build (@ts-expect-error would fail after the build)
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { default as openNext } from "../.open-next/worker.js";
import { InvalidEnvError, parseEnv } from "../src/lib/env";
import { createDb } from "../src/server/db/client-core";
import { errorName, log } from "../src/server/log";
import { cleanUpExpiredRows } from "../src/server/services/cleanup";
import { resetDemo } from "../src/server/services/demo";

const app = openNext as Required<Pick<ExportedHandler<CloudflareEnv>, "fetch">>;

const HSTS = "max-age=63072000; includeSubDomains";

/** HSTS only over HTTPS (on http://localhost the browser would get stuck on HTTPS). */
function withTransportSecurity(request: Request, response: Response): Response {
  if (new URL(request.url).protocol !== "https:") return response;
  const secured = new Response(response.body, response);
  secured.headers.set("Strict-Transport-Security", HSTS);
  return secured;
}

const RECIPE_PAGE = /^(\/en)?\/receitas\/[0-9a-zA-Z]{6,20}\/?$/;

/**
 * Recipes are immutable and the page has nothing user-specific: long public cache (HTML only; the
 * router's RSC requests vary by headers and are left out).
 */
function withRecipeCache(request: Request, response: Response): Response {
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    response.status !== 200 ||
    !RECIPE_PAGE.test(url.pathname) ||
    url.searchParams.has("_rsc") ||
    request.headers.has("RSC")
  ) {
    return response;
  }
  const cached = new Response(response.body, response);
  cached.headers.set(
    "Cache-Control",
    "public, max-age=3600, s-maxage=31536000, stale-while-revalidate=86400",
  );
  return cached;
}

/**
 * Outside production (staging), nothing goes to Google: robots.txt blocks everything and every
 * response carries X-Robots-Tag: noindex (the canonical already points to production; this avoids
 * duplicate content).
 */
function blockedOutsideProduction(request: Request, env: CloudflareEnv): Response | null {
  if (env.APP_ENV === "production" || new URL(request.url).pathname !== "/robots.txt") return null;
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}

function withNoIndex(env: CloudflareEnv, response: Response): Response {
  if (env.APP_ENV === "production") return response;
  const hidden = new Response(response.body, response);
  hidden.headers.set("X-Robots-Tag", "noindex, nofollow");
  return hidden;
}

const handler: ExportedHandler<CloudflareEnv> = {
  async fetch(request, env, ctx) {
    try {
      parseEnv(env);
    } catch (err) {
      // The Worker doesn't start without valid secrets (only the variable names go to the logs)
      const fields = err instanceof InvalidEnvError ? err.fields : ["unknown"];
      log({ level: "error", msg: "env_invalid", fields });
      return new Response("Service unavailable", { status: 503 });
    }
    const blocked = blockedOutsideProduction(request, env);
    if (blocked) return withTransportSecurity(request, blocked);
    const response = await app.fetch(request, env, ctx);
    return withTransportSecurity(request, withNoIndex(env, withRecipeCache(request, response)));
  },

  async scheduled(_event, env, ctx) {
    const db = createDb(env.DB);
    ctx.waitUntil(
      cleanUpExpiredRows(db).catch((err: unknown) => {
        log({ level: "error", msg: "cleanup_failed", name: errorName(err) });
      }),
    );
    // The shared demo account goes back to its starting day every hour
    if (env.DEMO === "on") {
      ctx.waitUntil(
        resetDemo(db).catch((err: unknown) => {
          log({ level: "error", msg: "demo_reset_failed", name: errorName(err) });
        }),
      );
    }
  },
};

export default handler;
