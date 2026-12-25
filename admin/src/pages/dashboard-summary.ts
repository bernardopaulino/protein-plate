import { counted, num, pct, plural, signedPct, tokens, usd } from "../format";
import { escapeHtml } from "../ui/html";
import { mealLabel } from "../labels";
import type { TopRecipe, TopRecipesMetrics, Window } from "../data/metrics";
import { recipeHref } from "./recipes";
import type { Loaded } from "../types";
import { FAILED_NOTE, arrowLink, card, emptyState, strip, stripCell } from "../ui/components";
import type { DashboardData } from "./dashboard";

/** HTML for the top of the dashboard: the key-numbers strip and the two short lists. */

/* ---------------------------------------------------------------- Stats strip */

const failedCell = (id: string, label: string, iconName: "users" | "ok" | "recipe" | "spark") =>
  stripCell({ id, iconName, label, figure: "—", lines: ["Não foi possível ler estes dados."] });

/** The change versus the previous 7 days ("+25% face aos 7 dias anteriores (8)"). */
function change(w: Window): string {
  return w.previous > 0
    ? `<strong>${escapeHtml(signedPct((w.recent - w.previous) / w.previous))}</strong> face aos 7 dias anteriores (${num(w.previous)})`
    : `${num(w.previous)} nos 7 dias anteriores`;
}

export function kpis(data: DashboardData): string {
  const u = data.users.ok ? data.users.value : null;
  const r = data.recipes.ok ? data.recipes.value : null;
  const a = data.active.ok ? data.active.value : null;
  const cells = [
    u
      ? stripCell({
          id: "kpi-contas",
          iconName: "users",
          label: "Utilizadores",
          figure: num(u.total),
          lines: [
            u.created.recent === 0
              ? "Nenhum novo nos últimos 7 dias"
              : `<strong>+${num(u.created.recent)}</strong> nos últimos 7 dias`,
            `${num(u.created.previous)} nos 7 dias anteriores · +${num(u.new30)} em 30 dias`,
          ],
        })
      : failedCell("kpi-contas", "Utilizadores", "users"),
    u
      ? stripCell({
          id: "kpi-onboarding",
          iconName: "ok",
          label: "Onboarding feito",
          figure: u.total > 0 ? pct(u.onboarded / u.total) : "—",
          lines: [`${num(u.onboarded)} de ${counted(u.total, "conta", "contas")}`],
        })
      : failedCell("kpi-onboarding", "Onboarding feito", "ok"),
    a
      ? stripCell({
          id: "kpi-ativos",
          iconName: "users",
          label: "Ativos (7 dias)",
          figure: num(a.weekly),
          lines: [
            "fizeram alguma coisa na app nos últimos 7 dias",
            u && u.total > 0 ? `${pct(a.weekly / u.total)} das contas` : "",
          ].filter(Boolean),
        })
      : failedCell("kpi-ativos", "Ativos (7 dias)", "users"),
    r
      ? stripCell({
          id: "kpi-receitas",
          iconName: "recipe",
          label: "Receitas novas",
          figure: num(r.created.recent),
          lines: [
            `nos últimos 7 dias · ${change(r.created)}`,
            `<strong>${num(r.today)}</strong> hoje · ${num(r.total)} desde o início`,
          ],
        })
      : failedCell("kpi-receitas", "Receitas novas", "recipe"),
    r
      ? stripCell({
          id: "kpi-custo",
          iconName: "spark",
          label: "Custo da IA (30 dias)",
          figure: escapeHtml(usd(r.last30.cost)),
          lines: [
            `${escapeHtml(tokens(r.last30.input))} tokens de entrada · ${escapeHtml(tokens(r.last30.output))} de saída`,
            `${escapeHtml(usd(r.allTime.cost))} desde o início (estimativa)`,
          ],
        })
      : failedCell("kpi-custo", "Custo da IA (30 dias)", "spark"),
  ];
  return strip(cells, "Números principais");
}

/* ---------------------------------------------------------------- Short lists */

function recipeList(
  id: string,
  title: string,
  loaded: Loaded<TopRecipesMetrics>,
  pick: (m: TopRecipesMetrics) => TopRecipe[],
  empty: [string, string],
): string {
  const aside = arrowLink("/receitas?ordem=guardadas", "Todas");
  if (!loaded.ok) return card({ id, title, aside, body: FAILED_NOTE });
  const items = pick(loaded.value);
  const body =
    items.length === 0
      ? emptyState("recipe", empty[0], empty[1])
      : `<ul class="short-list">${items
          .map(
            (r) =>
              `<li><a href="${escapeHtml(recipeHref(r.id))}"><span class="short-main"><span class="short-title">${escapeHtml(r.title)}</span><span class="short-sub">${escapeHtml(mealLabel(r.meal))}</span></span><span class="short-value">${num(r.n)} <span class="muted">${plural(r.n, "pessoa", "pessoas")}</span></span></a></li>`,
          )
          .join("")}</ul>`;
  return card({ id, title, aside, body, flush: items.length > 0 });
}

export function shortLists(loaded: Loaded<TopRecipesMetrics>): string {
  return `<div class="grid grid-2">${recipeList(
    "mais-guardadas",
    "Receitas mais guardadas",
    loaded,
    (m) => m.saved,
    ["Ainda sem receitas guardadas", "Aparecem quando alguém guardar uma receita."],
  )}
${recipeList("mais-no-dia", "Mais usadas nas refeições", loaded, (m) => m.inDay, [
  "Ainda ninguém tem uma receita numa refeição",
  "Aparecem quando alguém gera uma receita ou toca em “Usar receita”.",
])}</div>`;
}
