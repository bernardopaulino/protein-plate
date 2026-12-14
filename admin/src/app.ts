import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import type { KeySource } from "./http/access";
import { deleteAccount, endSessions, removeHealthData } from "./http/actions";
import { CSRF_FIELD, csrfToken, validCsrf } from "./http/csrf";
import { dashboardPage, type DashboardData } from "./pages/dashboard";
import { adminDb, isId, type AdminDb } from "./data/db";
import { FAVICON_SVG } from "./ui/favicon";
import { foodStats, parseFoodFilters, sortFoods } from "./data/food-stats";
import { foodDetail, foodPage } from "./pages/food-detail";
import { foodsPage } from "./pages/foods";
import { messagePage } from "./ui/layout";
import {
  healthMetrics,
  preferencesMetrics,
  recipesMetrics,
  topFoodsMetrics,
  topRecipesMetrics,
  usersMetrics,
} from "./data/metrics";
import { opsMetrics } from "./pages/ops";
import { parseRange, type Range } from "./data/range";
import { activeMetrics, cohortMetrics, funnelMetrics } from "./data/usage";
import { setNotice, takeNotice } from "./http/notice";
import {
  listRecipes,
  parseRecipeFilters,
  publicRecipeUrl,
  recipeDetail,
  recipeFacets,
} from "./data/recipes";
import { recipePage, recipesPage } from "./pages/recipes";
import { requireAccess } from "./http/require-access";
import STYLES from "./ui/styles.css";
import type { AdminEnv, Loaded } from "./types";
import {
  USER_SORTS,
  accountEmail,
  cleanQuery,
  listUsers,
  parsePage,
  userDetail,
  type UserSort,
} from "./data/users";
import { parseUserTab, userHref, usersPage } from "./pages/users";
import { deletePage, userPage } from "./pages/user-detail";

/**
 * Each dashboard source is read separately: if one fails, the rest still renders and whatever
 * depended on it says it failed. Only the error's name goes to the logs (a D1 error message can
 * include the parameters).
 */
async function load<T>(source: string, read: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (err) {
    console.error("admin_section_error", {
      section: source,
      name: err instanceof Error ? err.name : "unknown",
    });
    return { ok: false };
  }
}

export async function loadDashboard(
  db: AdminDb,
  now: number,
  range: Range,
): Promise<DashboardData> {
  const [users, recipes, topRecipes, ops, active, cohorts, funnel, preferences, foods, health] =
    await Promise.all([
      load("utilizadores", () => usersMetrics(db, now, range.weeks)),
      load("receitas", () => recipesMetrics(db, now, range.weeks)),
      load("receitas-top", () => topRecipesMetrics(db)),
      load("funcionamento", () => opsMetrics(db, now, range.days)),
      load("ativos", () => activeMetrics(db, now)),
      load("retencao", () => cohortMetrics(db, now)),
      load("ativacao", () => funnelMetrics(db, now)),
      load("preferencias", () => preferencesMetrics(db)),
      load("alimentos", () => topFoodsMetrics(db)),
      load("saude", () => healthMetrics(db)),
    ]);
  return { users, recipes, topRecipes, ops, active, cohorts, funnel, preferences, foods, health };
}

const notFound = (c: Context<AdminEnv>) =>
  c.html(messagePage("Página não encontrada", "Esta página não existe."), 404);

const forbiddenForm = (c: Context<AdminEnv>) =>
  c.html(
    messagePage(
      "Pedido recusado",
      "O formulário expirou ou não veio do backoffice. Volta à página e tenta de novo.",
    ),
    403,
  );

/** Action forms are small: the token and, for delete, the confirmation email. */
const smallForm = bodyLimit({
  maxSize: 4 * 1024,
  onError: (c) => c.html(messagePage("Pedido recusado", "O pedido é demasiado grande."), 413),
});

/** A form field's text (a file or a repeated field doesn't count). */
function field(body: Record<string, unknown>, name: string): string | null {
  const value = body[name];
  return typeof value === "string" ? value : null;
}

/**
 * The back office Worker. Everything sits behind Access (including the CSS, the icon and the error
 * pages). GETs only read, through the read-only D1; the actions (ending sessions, deleting health
 * data and deleting an account) are POSTs with the form token (csrf.ts), and each one's notice
 * goes in a single-use cookie (notice.ts). Logs only state the action: never the ID, the email or
 * the request body.
 * `getKeys` exists only for tests.
 */
export function createAdminApp({ getKeys }: { getKeys?: KeySource } = {}) {
  const app = new Hono<AdminEnv>()
    .use(
      secureHeaders({
        contentSecurityPolicy: {
          defaultSrc: ["'none'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'"],
          baseUri: ["'none'"],
          // Search, filters and actions: only to the back office itself
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
        // Nothing leaks to other sites; for same-origin requests the browser sends the origin (with
        // "no-referrer", a form POST sends "Origin: null", which csrf.ts rejects)
        referrerPolicy: "same-origin",
        xFrameOptions: "DENY",
        crossOriginResourcePolicy: "same-origin",
      }),
    )
    // On every response, including 403 and 404: nothing gets cached or indexed by search engines
    .use(async (c, next) => {
      await next();
      c.res.headers.set("Cache-Control", "no-store");
      c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
    })
    .use(requireAccess(getKeys))
    .get("/", async (c) => {
      const now = Date.now();
      const range = parseRange({ dias: c.req.query("dias"), semanas: c.req.query("semanas") });
      return c.html(
        dashboardPage({
          adminEmail: c.get("adminEmail"),
          now,
          range,
          data: await loadDashboard(adminDb(c.env.DB), now, range),
        }),
      );
    })
    .get("/utilizadores", async (c) => {
      const sort =
        USER_SORTS.find((s) => s === c.req.query("ordem")) ?? ("recentes" satisfies UserSort);
      const params = {
        q: cleanQuery(c.req.query("q")),
        sort,
        page: parsePage(c.req.query("pagina")),
      };
      const list = await listUsers(adminDb(c.env.DB), params);
      return c.html(
        usersPage({
          adminEmail: c.get("adminEmail"),
          now: Date.now(),
          list,
          params,
          notice: takeNotice(c, "users"),
        }),
      );
    })
    .get("/utilizadores/:id", async (c) => {
      const now = Date.now();
      const user = await userDetail(adminDb(c.env.DB), c.req.param("id"), now);
      if (!user) return notFound(c);
      return c.html(
        userPage({
          adminEmail: c.get("adminEmail"),
          now,
          user,
          csrf: csrfToken(c),
          tab: parseUserTab(c.req.query("separador")),
          notice: takeNotice(c, { userId: user.id }),
        }),
      );
    })
    .get("/utilizadores/:id/apagar", async (c) => {
      const now = Date.now();
      const user = await userDetail(adminDb(c.env.DB), c.req.param("id"), now);
      if (!user) return notFound(c);
      return c.html(deletePage({ adminEmail: c.get("adminEmail"), now, user, csrf: csrfToken(c) }));
    })
    .post("/utilizadores/:id/sessoes", smallForm, async (c) => {
      const id = c.req.param("id");
      const body = await c.req.parseBody();
      if (!validCsrf(c, field(body, CSRF_FIELD))) return forbiddenForm(c);
      if (!isId(id) || (await accountEmail(adminDb(c.env.DB), id)) === null) return notFound(c);
      const ended = await endSessions(c.env.DB, id);
      // Without the ID or the email: who and what stay in Access and in the request itself
      console.log("admin_action", { action: "end_sessions" });
      setNotice(c, { kind: "sessions", userId: id, count: Math.min(ended, 9999) });
      return c.redirect(userHref(id, "gestao"), 303);
    })
    .post("/utilizadores/:id/saude", smallForm, async (c) => {
      const id = c.req.param("id");
      const body = await c.req.parseBody();
      if (!validCsrf(c, field(body, CSRF_FIELD))) return forbiddenForm(c);
      if (!isId(id) || (await accountEmail(adminDb(c.env.DB), id)) === null) return notFound(c);
      const removed = await removeHealthData(c.env.DB, id, Date.now());
      console.log("admin_action", { action: "remove_health_data" });
      setNotice(c, { kind: "health", userId: id, removed });
      return c.redirect(userHref(id, "gestao"), 303);
    })
    .post("/utilizadores/:id/apagar", smallForm, async (c) => {
      const id = c.req.param("id");
      const body = await c.req.parseBody();
      if (!validCsrf(c, field(body, CSRF_FIELD))) return forbiddenForm(c);
      const db = adminDb(c.env.DB);
      const email = await accountEmail(db, id);
      if (email === null) return notFound(c);
      const typed = (field(body, "confirmar") ?? "").trim().toLowerCase();
      if (typed !== email.trim().toLowerCase()) {
        const now = Date.now();
        const user = await userDetail(db, id, now);
        if (!user) return notFound(c);
        return c.html(
          deletePage({
            adminEmail: c.get("adminEmail"),
            now,
            user,
            csrf: csrfToken(c),
            error: true,
          }),
          422,
        );
      }
      await deleteAccount(c.env.DB, id);
      console.log("admin_action", { action: "delete_account" });
      setNotice(c, { kind: "deleted" });
      return c.redirect("/utilizadores", 303);
    })
    .get("/receitas", async (c) => {
      const db = adminDb(c.env.DB);
      const filters = parseRecipeFilters({
        q: cleanQuery(c.req.query("q")),
        refeicao: c.req.query("refeicao"),
        modelo: c.req.query("modelo"),
        prompt: c.req.query("prompt"),
        posTreino: c.req.query("posTreino"),
        ordem: c.req.query("ordem"),
        page: parsePage(c.req.query("pagina")),
      });
      const [list, facets] = await Promise.all([listRecipes(db, filters), recipeFacets(db)]);
      return c.html(
        recipesPage({ adminEmail: c.get("adminEmail"), now: Date.now(), list, filters, facets }),
      );
    })
    .get("/receitas/:id", async (c) => {
      const recipe = await recipeDetail(adminDb(c.env.DB), c.req.param("id"));
      if (!recipe) return notFound(c);
      return c.html(
        recipePage({
          adminEmail: c.get("adminEmail"),
          now: Date.now(),
          recipe,
          publicUrl: publicRecipeUrl(c.env.APP_URL, recipe.id),
        }),
      );
    })
    .get("/alimentos", async (c) => {
      const filters = parseFoodFilters({
        q: cleanQuery(c.req.query("q")),
        ordem: c.req.query("ordem"),
        categoria: c.req.query("categoria"),
      });
      const all = await foodStats(adminDb(c.env.DB));
      return c.html(
        foodsPage({
          adminEmail: c.get("adminEmail"),
          now: Date.now(),
          all,
          shown: sortFoods(all, filters),
          filters,
        }),
      );
    })
    .get("/alimentos/:id", async (c) => {
      const detail = await foodDetail(adminDb(c.env.DB), c.req.param("id"));
      if (!detail) return notFound(c);
      return c.html(foodPage({ adminEmail: c.get("adminEmail"), now: Date.now(), detail }));
    })
    .get("/styles.css", (c) => c.body(STYLES, 200, { "Content-Type": "text/css; charset=utf-8" }))
    // Without it, every page requested /favicon.ico and got a 404
    .get("/favicon.svg", (c) => c.body(FAVICON_SVG, 200, { "Content-Type": "image/svg+xml" }));

  app.notFound(notFound);

  app.onError((err, c) => {
    // Only the error name: a D1 error message can include the query parameters
    console.error("admin_unhandled_error", { path: c.req.routePath, name: err.name });
    return c.html(messagePage("Erro", "Não foi possível mostrar esta página."), 500);
  });

  return app;
}
