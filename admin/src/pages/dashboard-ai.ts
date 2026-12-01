import { counted, num, usd } from "../format";
import { escapeHtml } from "../ui/html";
import type { RecipesMetrics, TokenWindow } from "../data/metrics";
import { AI_PRICES_USD_PER_MTOK } from "../data/pricing";
import type { Loaded } from "../types";
import { FAILED_NOTE, arrowLink, card, note, row, tableScroll } from "../ui/components";

/** O HTML do bloco da IA do Painel: os tokens e o custo por modelo e as receitas guardadas. */

/* ---------------------------------------------------------------- IA e receitas */

function modelTable(caption: string, w: TokenWindow): string {
  if (w.byModel.length === 0) return note("Nenhuma receita gerada neste período.");
  const rows = w.byModel
    .map(
      (m) =>
        `<tr><th scope="row"><code>${escapeHtml(m.model)}</code></th><td class="num">${num(m.recipes)}</td><td class="num">${num(m.input)}</td><td class="num">${num(m.output)}</td><td class="num">${m.cost === null ? `<span class="muted">sem preço</span>` : escapeHtml(usd(m.cost))}</td></tr>`,
    )
    .join("");
  const total =
    w.byModel.length > 1
      ? `<tfoot><tr><th scope="row">Total</th><td class="num">${num(w.recipes)}</td><td class="num">${num(w.input)}</td><td class="num">${num(w.output)}</td><td class="num">${escapeHtml(usd(w.cost))}</td></tr></tfoot>`
      : "";
  return tableScroll(
    caption,
    `<table><caption class="visually-hidden">${escapeHtml(caption)}</caption><thead><tr><th scope="col">Modelo</th><th scope="col" class="num">Receitas</th><th scope="col" class="num">Tokens de entrada</th><th scope="col" class="num">Tokens de saída</th><th scope="col" class="num">Custo estimado</th></tr></thead><tbody>${rows}</tbody>${total}</table>`,
  );
}

function priceNote(): string {
  const prices = Object.entries(AI_PRICES_USD_PER_MTOK)
    .map(
      ([model, p]) =>
        `<code>${escapeHtml(model)}</code>: ${escapeHtml(usd(p.input))} por 1M de tokens de entrada e ${escapeHtml(usd(p.output))} por 1M de saída`,
    )
    .join("; ");
  return `<p class="card-foot">Estimativa com os preços de <code>admin/src/data/pricing.ts</code> (${prices}). Cada receita gera-se uma vez: os pedidos servidos pela cache ou pela biblioteca não gastam tokens e não aparecem aqui. As receitas pré-geradas pela Batch API custaram metade do que se mostra.</p>`;
}

export function aiRow(loaded: Loaded<RecipesMetrics>): string {
  if (!loaded.ok) return row("ia", "IA e receitas", "", FAILED_NOTE);
  const r = loaded.value;
  const missing = r.allTime.byModel.reduce((sum, m) => sum + m.missing, 0);
  const usage = card({
    id: "custos",
    title: "Tokens e custo por modelo",
    flush: true,
    body: `<div class="card-section"><h3 class="section-title">Últimos 30 dias</h3></div>${modelTable("Tokens e custo por modelo, nos últimos 30 dias", r.last30)}
<div class="card-section"><h3 class="section-title">Desde o início</h3></div>${modelTable("Tokens e custo por modelo, desde o início", r.allTime)}
${missing > 0 ? `<p class="card-foot">${counted(missing, "receita sem os tokens guardados", "receitas sem os tokens guardados")} (não entram no custo).</p>` : ""}${priceNote()}`,
  });
  const avg = r.allTime.recipes > 0 ? r.allTime.cost / r.allTime.recipes : 0;
  const saved = card({
    id: "guardadas",
    title: "Receitas guardadas",
    body: `<div class="stats">
<div class="stat"><p class="stat-value">${num(r.saved)}</p><p class="stat-label">guardadas (todas as contas)</p></div>
<div class="stat"><p class="stat-value">${num(r.saved7)}</p><p class="stat-label">nos últimos 7 dias</p></div>
<div class="stat"><p class="stat-value">${num(r.savers)}</p><p class="stat-label">${r.savers === 1 ? "pessoa com receitas guardadas" : "pessoas com receitas guardadas"}</p></div>
<div class="stat"><p class="stat-value">${escapeHtml(usd(avg))}</p><p class="stat-label">custo médio por receita</p></div>
</div>
<p class="card-foot">${arrowLink("/receitas", "Ver as receitas")}</p>`,
  });
  return row(
    "ia",
    "IA e receitas",
    "Os tokens que cada receita nova gastou e o custo estimado.",
    `<div class="grid grid-split">${usage}\n${saved}</div>`,
  );
}
