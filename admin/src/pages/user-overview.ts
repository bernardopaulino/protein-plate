import { catalogFood, foodName } from "../data/foods";
import { counted, dateTimeLabel, dayLabel, grams, num } from "../format";
import { escapeHtml } from "../ui/html";
import {
  CATEGORY_LABEL,
  DIET_LABEL,
  EQUIPMENT_LABEL,
  labelOf,
  mealLabel,
  providerLabel,
} from "../labels";
import { healthLine } from "../privacy";
import type { UserDetail, UserProfile } from "../data/users";
import { DASH, card, cardMeta, detailsGrid, note } from "../ui/components";
import { dateOrDash, timeAgo } from "./users";

/** Os cartões da "Visão geral" da ficha: a conta, as preferências e os alimentos de que gosta. */

export function accountCard(u: UserDetail, now: number): string {
  const providers =
    u.providers.length === 0
      ? DASH
      : u.providers
          .map(
            (a) =>
              `${escapeHtml(providerLabel(a.id))} <span class="muted">desde ${escapeHtml(dayLabel(a.createdAt, true))}</span>`,
          )
          .join("<br>");
  const p = u.profile;
  const items: [string, string][] = [
    ["Email", escapeHtml(u.email)],
    ["ID", `<code>${escapeHtml(u.id)}</code>`],
    ["Criada", escapeHtml(dateTimeLabel(u.createdAt))],
    ["Entra com", providers],
    [
      "Onboarding",
      p?.onboardedAt
        ? `Feito a ${escapeHtml(dateTimeLabel(p.onboardedAt))}`
        : `<span class="muted">Por fazer</span>`,
    ],
    [
      "Termos e privacidade",
      p?.consentVersion
        ? `Versão ${num(p.consentVersion)}, a ${dateOrDash(p.consentedAt)}`
        : `<span class="muted">Sem registo</span>`,
    ],
    ["Última atividade", timeAgo(u.lastActiveAt, now)],
    ["Dados de saúde", escapeHtml(healthLine(p?.healthConsentAt ?? null))],
  ];
  return card({ id: "ficha-conta", title: "Conta", body: detailsGrid(items) });
}

function mealsText(p: UserProfile): string {
  if (p.meals.length === 0) return DASH;
  return p.meals
    .map((meal) => {
      const tags = [
        meal === p.preWorkoutMeal ? "pré-treino" : "",
        meal === p.postWorkoutMeal ? "pós-treino" : "",
      ].filter(Boolean);
      return `${escapeHtml(mealLabel(meal))}${tags.length ? ` <span class="muted">(${tags.join(", ")})</span>` : ""}`;
    })
    .join("<br>");
}

export function preferencesCard(p: UserProfile | null): string {
  if (!p) {
    return card({
      id: "ficha-preferencias",
      title: "Preferências",
      body: note("Esta conta ainda não tem perfil: não chegou a guardar a meta nem o onboarding."),
    });
  }
  const training =
    p.preWorkoutMeal === null && p.postWorkoutMeal === null
      ? "Sem refeições à volta do treino"
      : [
          p.preWorkoutMeal ? `Pré-treino ao ${mealLabel(p.preWorkoutMeal).toLowerCase()}` : "",
          p.postWorkoutMeal ? `pós-treino ao ${mealLabel(p.postWorkoutMeal).toLowerCase()}` : "",
        ]
          .filter(Boolean)
          .join(", ");
  const items: [string, string][] = [
    ["Meta diária", `<strong>${escapeHtml(grams(p.dailyTargetG))}</strong> de proteína`],
    ["Refeições", `${num(p.meals.length)} por dia<br>${mealsText(p)}`],
    ["Treino", escapeHtml(training.charAt(0).toUpperCase() + training.slice(1))],
    ["Alimentação", escapeHtml(labelOf(DIET_LABEL, p.diet))],
    [
      "Equipamento",
      p.equipment.length === 0
        ? DASH
        : escapeHtml(p.equipment.map((e) => labelOf(EQUIPMENT_LABEL, e)).join(", ")),
    ],
    ["Tempo para cozinhar", `Até ${num(p.cookMinutes)} min`],
    ["Língua", p.locale === "en" ? "Inglês" : "Português"],
    ["Perfil atualizado", escapeHtml(dateTimeLabel(p.updatedAt))],
  ];
  return card({ id: "ficha-preferencias", title: "Preferências", body: detailsGrid(items) });
}

export function likedFoodsCard(p: UserProfile | null): string {
  const foods = p?.likedFoods ?? [];
  const body =
    foods.length === 0
      ? note("Ainda sem alimentos escolhidos.")
      : `<ul class="chips">${foods
          .map((id) => {
            const food = catalogFood(id);
            const title = food ? CATEGORY_LABEL[food.category] : "Fora do catálogo";
            return `<li class="chip" title="${escapeHtml(title)}">${escapeHtml(foodName(id))}</li>`;
          })
          .join("")}</ul>`;
  return card({
    id: "ficha-alimentos",
    title: "Alimentos de que gosta",
    aside: foods.length ? cardMeta(counted(foods.length, "alimento", "alimentos")) : "",
    body,
  });
}
