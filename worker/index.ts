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
import { EmailMessage } from "cloudflare:email";
import { deleteExpiredDemos } from "../src/server/services/demo";
import { alertEmail, markAlertsSent, newOpsAlerts } from "../src/server/services/ops-alerts";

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

/** The optional send_email binding (Email Routing), if this environment has one. */
function alertSender(env: CloudflareEnv): ((message: EmailMessage) => Promise<void>) | null {
  const binding: unknown = Reflect.get(env, "ALERTS");
  if (typeof binding !== "object" || binding === null) return null;
  const send: unknown = Reflect.get(binding, "send");
  if (typeof send !== "function") return null;
  return async (message) => {
    await Reflect.apply(send, binding, [message]);
  };
}

/**
 * Hourly: what needs attention since yesterday (the backoffice's rules), at most once a day per
 * alert. Always to the Worker logs; by email too when the environment has the ALERTS binding and
 * ALERT_TO / ALERT_FROM.
 */
async function sendOpsAlerts(env: CloudflareEnv, db: ReturnType<typeof createDb>): Promise<void> {
  const alerts = await newOpsAlerts(db);
  if (alerts.length === 0) return;
  log({ level: "error", msg: "ops_alert", alerts });
  const { ALERT_TO: to, ALERT_FROM: from, BETTER_AUTH_URL: appUrl } = parseEnv(env);
  const sender = alertSender(env);
  if (sender && to && from) {
    await sender(new EmailMessage(from, to, alertEmail({ from, to, alerts, appUrl })));
  }
  await markAlertsSent(db, alerts);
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
    ctx.waitUntil(
      sendOpsAlerts(env, db).catch((err: unknown) => {
        log({ level: "error", msg: "ops_alert_failed", name: errorName(err) });
      }),
    );
    // Demo accounts last as long as their session (even with the demo turned off: none is left)
    ctx.waitUntil(
      deleteExpiredDemos(db).catch((err: unknown) => {
        log({ level: "error", msg: "demo_cleanup_failed", name: errorName(err) });
      }),
    );
  },
};

export default handler;
