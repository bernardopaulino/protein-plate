import { ALLERGENS } from "../../../src/domain/food";
import { catalogFood, foodName } from "../data/foods";
import { counted, num, pct } from "../format";
import { escapeHtml } from "../ui/html";
import { ALLERGEN_LABEL, CATEGORY_LABEL, DIET_LABEL, EQUIPMENT_LABEL, labelOf } from "../labels";
import type { Bucket, HealthMetrics, PreferencesMetrics, TopFoodsMetrics } from "../data/metrics";
import { MIN_GROUP, healthCount } from "../privacy";
import type { Loaded } from "../types";
import {
  FAILED_NOTE,
  arrowLink,
  barList,
  card,
  cardMeta,
  emptyState,
  note,
  row,
  tableScroll,
  type BarItem,
} from "../ui/components";

/** O HTML dos blocos de baixo do Painel: as preferências, os alimentos e a saúde (só agregada). */

/* ---------------------------------------------------------------- Preferências */

/** "12 · 40%": a contagem e a parte das contas com o onboarding feito. */
const share = (n: number, base: number) => (base > 0 ? `${num(n)} · ${pct(n / base)}` : num(n));

function bucketsCard(
  id: string,
  title: string,
  items: readonly BarItem[],
  base: number,
  caption: string,
): string {
  return card({
    id,
    title,
    body:
      items.length === 0 || base === 0
        ? note("Ainda sem contas com o onboarding feito.")
        : barList(
            items.map((i) => ({ ...i, text: share(i.value, base) })),
            caption,
          ),
  });
}

const bucketItems = (buckets: readonly Bucket[], label: (key: string) => string): BarItem[] =>
  buckets.map((b) => ({ label: label(b.key), value: b.n }));

export function preferencesRow(loaded: Loaded<PreferencesMetrics>): string {
  if (!loaded.ok) return row("preferencias", "Preferências", "", FAILED_NOTE);
  const p = loaded.value;
  const base = p.onboarded;
  const trainCard = card({
    id: "treino",
    title: "Treino",
    body:
      base === 0
        ? note("Ainda sem contas com o onboarding feito.")
        : `<p class="big-figure">${escapeHtml(pct(p.training.any / base))}</p><p class="panel-sub">treinam (têm uma refeição antes ou depois do treino): ${num(p.training.any)} de ${num(base)}.</p>${barList(
            [
              { label: "Pré-treino", value: p.training.pre, text: share(p.training.pre, base) },
              { label: "Pós-treino", value: p.training.post, text: share(p.training.post, base) },
            ],
            "Refeições à volta do treino",
          )}`,
  });
  const kcalCard = card({
    id: "calorias",
    title: "Calorias",
    body:
      base === 0
        ? note("Ainda sem contas com o onboarding feito.")
        : `<p class="big-figure">${escapeHtml(pct(p.showKcal / base))}</p><p class="panel-sub">veem as calorias no "Hoje" (só informação; desligado por defeito): ${num(p.showKcal)} de ${num(base)}.</p>`,
  });
  return row(
    "preferencias",
    "Preferências",
    `Das ${counted(base, "conta", "contas")} com o onboarding feito; a percentagem é dessas contas.`,
    `<div class="grid grid-3">${bucketsCard(
      "dietas",
      "Alimentação",
      bucketItems(p.diets, (k) => labelOf(DIET_LABEL, k)),
      base,
      "Contas por tipo de alimentação",
    )}
${bucketsCard(
  "refeicoes",
  "Refeições por dia",
  bucketItems(p.mealCounts, (k) => `${k} ${k === "1" ? "refeição" : "refeições"}`),
  base,
  "Contas por número de refeições por dia",
)}
${trainCard}
${bucketsCard(
  "tempo",
  "Tempo para cozinhar",
  bucketItems(p.cookMinutes, (k) => `Até ${k} min`),
  base,
  "Contas por tempo para cozinhar",
)}
${bucketsCard(
  "equipamento",
  "Equipamento",
  bucketItems(p.equipment, (k) => labelOf(EQUIPMENT_LABEL, k)),
  base,
  "Contas com cada equipamento de cozinha",
)}
${kcalCard}</div>`,
  );
}

/* ---------------------------------------------------------------- Alimentos */

function foodItems(buckets: readonly Bucket[]): BarItem[] {
  return buckets.map((b) => {
    const food = catalogFood(b.key);
    return {
      label: foodName(b.key),
      sub: food ? CATEGORY_LABEL[food.category] : "Fora do catálogo",
      value: b.n,
      href: food ? `/alimentos/${encodeURIComponent(b.key)}` : undefined,
    };
  });
}

export function foodsRow(loaded: Loaded<TopFoodsMetrics>): string {
  if (!loaded.ok) return row("alimentos", "Alimentos", "", FAILED_NOTE);
  const f = loaded.value;
  const liked = card({
    id: "mais-escolhidos",
    title: "Mais escolhidos",
    aside: arrowLink("/alimentos", "Todos"),
    body:
      f.liked.length === 0
        ? emptyState(
            "food",
            "Ainda ninguém escolheu alimentos",
            "Aparecem quando as pessoas fizerem o onboarding.",
          )
        : barList(
            foodItems(f.liked).map((i) => ({ ...i, text: counted(i.value, "pessoa", "pessoas") })),
            "Alimentos mais escolhidos no onboarding, por número de pessoas",
          ),
  });
  const used = card({
    id: "mais-usados",
    title: "Mais usados nas receitas",
    aside: arrowLink("/alimentos?ordem=receitas", "Todos"),
    body:
      f.inRecipes.length === 0
        ? emptyState("recipe", "Ainda sem receitas", "Aparecem quando a app gerar as primeiras.")
        : barList(
            foodItems(f.inRecipes).map((i) => ({
              ...i,
              text: counted(i.value, "receita", "receitas"),
            })),
            "Alimentos mais usados nas receitas geradas, por número de receitas",
          ),
  });
  return row(
    "alimentos",
    "Alimentos",
    `Os 15 primeiros. ${counted(f.choosers, "pessoa escolheu", "pessoas escolheram")} alimentos de que gostam e que têm em casa.`,
    `<div class="grid grid-2">${liked}\n${used}</div>`,
  );
}

/* ---------------------------------------------------------------- Saúde (só agregado) */

export function healthDataRow(loaded: Loaded<HealthMetrics>): string {
  if (!loaded.ok) return row("saude", "Dados de saúde", "", FAILED_NOTE);
  const h = loaded.value;
  const rows = ALLERGENS.map((a) => {
    const n = h.byAllergen.get(a) ?? 0;
    return `<tr><th scope="row">${escapeHtml(ALLERGEN_LABEL[a])}</th><td class="num${n < MIN_GROUP ? " zero" : ""}">${escapeHtml(healthCount(n))}</td></tr>`;
  }).join("");
  const body = `<div class="stats">
<div class="stat"><p class="stat-value">${num(h.consented)}</p><p class="stat-label">${h.consented === 1 ? "conta com consentimento de dados de saúde" : "contas com consentimento de dados de saúde"}</p></div>
<div class="stat"><p class="stat-value">${escapeHtml(healthCount(h.withAllergies))}</p><p class="stat-label">com pelo menos uma alergia ou intolerância</p></div>
</div>
${tableScroll("Pessoas por alergénio", `<table><caption>Pessoas por alergénio (abaixo de ${MIN_GROUP}, “&lt;${MIN_GROUP}”)</caption><thead><tr><th scope="col">Alergénio</th><th scope="col" class="num">Pessoas</th></tr></thead><tbody>${rows}</tbody></table>`)}
<p class="card-foot">Só contagens, nunca por pessoa: abaixo de ${MIN_GROUP} pessoas aparece “&lt;${MIN_GROUP}” (também o zero). O peso nunca aparece no backoffice.</p>`;
  return row(
    "saude",
    "Dados de saúde",
    "Só agregados: as alergias de quem deu o consentimento de dados de saúde.",
    card({ id: "alergias", title: "Alergias e intolerâncias", aside: cardMeta("Agregado"), body }),
  );
}
