import { FOODS } from "../../../src/content/foods.generated";
import { TODO } from "../../../src/domain/contracts/food";
import { icon, type IconName } from "../ui/charts";
import { counted, num, plural } from "../format";
import { escapeHtml } from "../ui/html";
import { pageShell } from "../ui/layout";
import type {
  HealthMetrics,
  PreferencesMetrics,
  RecipesMetrics,
  TopFoodsMetrics,
  TopRecipesMetrics,
  UsersMetrics,
} from "../data/metrics";
import { healthRow, healthTiles, type OpsMetrics } from "./ops";
import { GROWTH_WEEKS, HEALTH_DAYS, rangeHref, type Range } from "../data/range";
import type { Loaded } from "../types";
import { arrowLink, card, cardMeta, rangeControl } from "../ui/components";
import type { ActiveMetrics, Cohort, FunnelMetrics } from "../data/usage";
import { activeRow, funnelRow, retentionRow } from "./usage-sections";
import { kpis, shortLists } from "./dashboard-summary";
import { growthRow } from "./dashboard-growth";
import { aiRow } from "./dashboard-ai";
import { foodsRow, healthDataRow, preferencesRow } from "./dashboard-sections";

/** Tudo o que o Painel mostra, lido de uma vez (app.ts); cada fonte pode falhar sozinha. */
export interface DashboardData {
  users: Loaded<UsersMetrics>;
  recipes: Loaded<RecipesMetrics>;
  topRecipes: Loaded<TopRecipesMetrics>;
  ops: Loaded<OpsMetrics>;
  active: Loaded<ActiveMetrics>;
  cohorts: Loaded<Cohort[]>;
  funnel: Loaded<FunnelMetrics>;
  preferences: Loaded<PreferencesMetrics>;
  foods: Loaded<TopFoodsMetrics>;
  health: Loaded<HealthMetrics>;
}

/* ---------------------------------------------------------------- Períodos */

/** O período do funcionamento, em dias; o link mantém as semanas e volta ao bloco. */
export function daysControl(range: Range): string {
  return rangeControl(
    "periodo-dias",
    "Últimos",
    "dias",
    HEALTH_DAYS,
    range.days,
    (days) => `${rangeHref({ ...range, days: days as Range["days"] })}#funcionamento`,
  );
}

/** O período do crescimento, em semanas; o link mantém os dias e volta ao bloco. */
export function weeksControl(range: Range): string {
  return rangeControl(
    "periodo-semanas",
    "Últimas",
    "semanas",
    GROWTH_WEEKS,
    range.weeks,
    (weeks) => `${rangeHref({ ...range, weeks: weeks as Range["weeks"] })}#crescimento`,
  );
}

/* ---------------------------------------------------------------- Precisa de ti */

interface Todo {
  tone: "attention" | "ok";
  iconName: IconName;
  title: string;
  sub: string;
  link?: { href: string; label: string };
}

/** Os alimentos do catálogo ainda com valores provisórios (a curadoria da TCA por fazer). */
export const PROVISIONAL_FOODS = FOODS.filter((f) => f.tcaCode === TODO).length;

/**
 * "Precisa de ti": o que pede uma ação, primeiro na página. Os indicadores do funcionamento em
 * atenção, os modelos sem preço (o custo fica por baixo) e os alimentos com valores provisórios;
 * sem nada disso, uma só linha a dizê-lo.
 */
export function needsYou(data: DashboardData, range: Range): string {
  const todos: Todo[] = [];
  if (data.ops.ok) {
    for (const tile of healthTiles(data.ops.value)) {
      if (tile.status !== "attention") continue;
      todos.push({
        tone: "attention",
        iconName: tile.iconName,
        title: tile.title,
        sub: tile.reason,
        link: { href: "#funcionamento", label: "Ver" },
      });
    }
  } else {
    todos.push({
      tone: "attention",
      iconName: "server",
      title: "Funcionamento por ler",
      sub: "Não foi possível ler os contadores da app. Recarrega a página.",
    });
  }
  if (data.recipes.ok) {
    const unpriced = data.recipes.value.last30.byModel.filter(
      (m) => m.cost === null && m.model !== "mock",
    );
    if (unpriced.length > 0) {
      todos.push({
        tone: "attention",
        iconName: "spark",
        title: `${plural(unpriced.length, "Modelo sem preço", "Modelos sem preço")}: ${unpriced.map((m) => m.model).join(", ")}`,
        sub: "As receitas destes modelos não entram no custo. Acrescenta o preço em admin/src/data/pricing.ts.",
        link: { href: "#ia", label: "Ver" },
      });
    }
  }
  if (PROVISIONAL_FOODS > 0) {
    todos.push({
      tone: "attention",
      iconName: "food",
      title: counted(
        PROVISIONAL_FOODS,
        "alimento com valores provisórios",
        "alimentos com valores provisórios",
      ),
      sub: "A curadoria da TCA do INSA ainda não está feita: a proteína destes alimentos é provisória.",
      link: { href: "/alimentos", label: "Ver" },
    });
  }
  if (todos.length === 0) {
    todos.push({
      tone: "ok",
      iconName: "ok",
      title: "Tudo em ordem",
      sub: "Nenhum indicador do funcionamento pede atenção, todos os modelos têm preço e o catálogo está curado.",
    });
  }
  const items = todos
    .map(
      (t) =>
        `<li class="todo-${t.tone}"><span class="todo-dot" aria-hidden="true"></span>${icon(t.iconName)}<div class="todo-text"><p class="todo-title">${escapeHtml(t.title)}</p><p class="todo-sub">${escapeHtml(t.sub)}</p></div>${t.link ? arrowLink(t.link.href, t.link.label) : ""}</li>`,
    )
    .join("");
  return card({
    id: "precisa",
    title: "Precisa de ti",
    aside: cardMeta(`Funcionamento dos últimos ${num(range.days)} dias`),
    body: `<ul class="todo">${items}</ul>`,
    flush: true,
  });
}

/* ---------------------------------------------------------------- Página */

/**
 * O Painel, por ordem (como no backoffice do Rejection Quest): o que precisa de uma ação, os
 * números principais, duas listas curtas e, por baixo, os blocos com os gráficos (funcionamento,
 * crescimento, pessoas ativas, retenção e ativação), a IA, as preferências, os alimentos e os
 * dados de saúde agregados.
 */
export function dashboardPage({
  adminEmail,
  now,
  range,
  data,
}: {
  adminEmail: string;
  now: number;
  range: Range;
  data: DashboardData;
}): string {
  const day = new Date(now).toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return pageShell({
    title: "Painel",
    section: "painel",
    adminEmail,
    now,
    heading: "Painel",
    sub: `${escapeHtml(day.charAt(0).toUpperCase() + day.slice(1))} · o funcionamento, o uso da app e o custo da IA.`,
    about:
      "<p>Só totais e contagens, nunca uma pessoa. “Ativos” são as pessoas que fizeram alguma coisa na app (entraram, pediram ou guardaram uma receita, mudaram o dia ou as preferências). O funcionamento vem dos contadores diários da app, sem pessoas. As preferências contam só as contas com o onboarding feito. O custo é uma estimativa a partir dos tokens guardados em cada receita.</p>",
    body: [
      needsYou(data, range),
      kpis(data),
      shortLists(data.topRecipes),
      healthRow(data.ops, now, daysControl(range)),
      growthRow(data, now, weeksControl(range)),
      activeRow(data.active),
      retentionRow(data.cohorts, now),
      funnelRow(data.funnel),
      aiRow(data.recipes),
      preferencesRow(data.preferences),
      foodsRow(data.foods),
      healthDataRow(data.health),
    ].join("\n"),
  });
}
