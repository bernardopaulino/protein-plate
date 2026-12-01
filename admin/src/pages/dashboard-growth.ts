import { columnChart, type Column } from "../ui/charts";
import { DAY_MS, counted, dayLabel, num, weekStartDay } from "../format";
import { escapeHtml } from "../ui/html";
import { FAILED_NOTE, dataDetails, dataTable, row } from "../ui/components";
import type { DashboardData } from "./dashboard";

/** O HTML do bloco de crescimento do Painel: as contas e as receitas novas por semana. */

/* ---------------------------------------------------------------- Gráficos */

function chartPanel(id: string, title: string, sub: string, plot: string, data: string): string {
  return `<article class="card chart" aria-labelledby="${id}">
<div class="card-head"><h3 id="${id}">${escapeHtml(title)}</h3></div>
<div class="chart-body">
<p class="chart-sub">${sub}</p>
${plot}
${dataDetails("Ver os dados", data)}
</div>
</article>`;
}

/** As datas por baixo de um gráfico: a primeira, a do meio e a atual. */
function axis(labels: readonly [string, string, string]): string {
  return `<p class="axis" aria-hidden="true">${labels.map((l) => `<span>${escapeHtml(l)}</span>`).join("")}</p>`;
}

function plot(columns: readonly Column[], label: string, height: number, axisHtml: string) {
  const top = Math.max(0, ...columns.map((c) => c.value));
  const yAxis = `<p class="y-axis" aria-hidden="true"><span>${top > 0 ? num(top) : ""}</span><span>0</span></p>`;
  return `<div class="plot">${yAxis}<div class="plot-area">${columnChart(columns, { height, label })}${axisHtml}</div></div>`;
}

/** O máximo de uma série ("Máximo: 12, na semana de 3 nov."). */
function peak(values: readonly number[], keys: readonly number[], label: (key: number) => string) {
  let best = -1;
  values.forEach((v, i) => {
    if (v > 0 && (best < 0 || v >= (values[best] ?? 0))) best = i;
  });
  const key = keys[best];
  return best < 0 || key === undefined
    ? null
    : `Máximo: <strong>${num(values[best] ?? 0)}</strong>, ${escapeHtml(label(key))}.`;
}

/** Um gráfico de colunas por semana (as contas novas ou as receitas novas). */
function weeklyChart({
  id,
  title,
  weeks,
  values,
  now,
  noun,
  empty,
}: {
  id: string;
  title: string;
  weeks: readonly number[];
  values: readonly number[];
  now: number;
  noun: [string, string];
  empty: string;
}): string {
  const current = weekStartDay(now);
  const columns: Column[] = weeks.map((week, i) => {
    const value = values[i] ?? 0;
    const partial = week === current;
    return {
      value,
      partial,
      title: `Semana de ${dayLabel(week * DAY_MS)}${partial ? " (em curso)" : ""}: ${counted(value, noun[0], noun[1])}`,
    };
  });
  const weekText = (week: number) =>
    week === current ? "esta semana" : dayLabel(week * DAY_MS, true);
  const sub = peak(values, weeks, (w) => `na semana de ${dayLabel(w * DAY_MS)}`) ?? empty;
  const first = weeks[0] ?? current;
  const middle = weeks[Math.floor((weeks.length - 1) / 2)] ?? current;
  return chartPanel(
    id,
    title,
    `${sub} A semana em curso, mais clara.`,
    plot(
      columns,
      `${title}, nas últimas ${weeks.length} semanas`,
      120,
      axis([dayLabel(first * DAY_MS), dayLabel(middle * DAY_MS), "esta semana"]),
    ),
    dataTable(
      `${title}, da mais recente`,
      ["Semana de", noun[1].charAt(0).toUpperCase() + noun[1].slice(1)],
      weeks
        .map((week, i) => ({ head: escapeHtml(weekText(week)), cells: [values[i] ?? 0] }))
        .reverse(),
    ),
  );
}

export function growthRow(data: DashboardData, now: number, filterHtml: string): string {
  const failed = (title: string) =>
    `<article class="card chart"><div class="card-head"><h3>${escapeHtml(title)}</h3></div><div class="chart-body">${FAILED_NOTE}</div></article>`;
  const users = data.users.ok
    ? weeklyChart({
        id: "grafico-contas",
        title: "Contas novas por semana",
        weeks: data.users.value.weeks,
        values: data.users.value.createdPerWeek,
        now,
        noun: ["conta nova", "contas novas"],
        empty: "Nenhuma conta nova nestas semanas.",
      })
    : failed("Contas novas por semana");
  const recipes = data.recipes.ok
    ? weeklyChart({
        id: "grafico-receitas",
        title: "Receitas novas por semana",
        weeks: data.recipes.value.weeks,
        values: data.recipes.value.perWeek,
        now,
        noun: ["receita nova", "receitas novas"],
        empty: "Nenhuma receita nova nestas semanas.",
      })
    : failed("Receitas novas por semana");
  return row(
    "crescimento",
    "Crescimento",
    "Semanas de segunda a domingo, em UTC. As receitas são as novas (as da cache não contam).",
    `<div class="grid grid-2">${users}\n${recipes}</div>`,
    filterHtml,
  );
}
