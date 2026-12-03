import { icon } from "../ui/charts";
import { CSRF_FIELD } from "../http/csrf";
import { agoLabel, counted, dateTimeLabel, dayLabel, num } from "../format";
import { escapeHtml } from "../ui/html";
import { pageShell } from "../ui/layout";
import { healthLine } from "../privacy";
import type { UserDetail } from "../data/users";
import { avatar, card, detailsGrid, moreMenu, tabs, DASH, type MenuItem } from "../ui/components";
import {
  actionHref,
  dateOrDash,
  onboardingPill,
  providersText,
  userHref,
  type UserTab,
} from "./users";
import { accountCard, likedFoodsCard, preferencesCard } from "./user-overview";
import { dayCard, historyCard, savedCard } from "./user-day";

/** Each account's detail page (with the management cards) and the delete confirmation. */

/** The end-sessions form (on the sessions card and in the detail page menu). */
function endSessionsForm(u: UserDetail, csrf: string, buttonClass: string): string {
  const count = u.sessions.active;
  return `<form method="post" action="${escapeHtml(actionHref(u.id, "sessoes"))}"><input type="hidden" name="${CSRF_FIELD}" value="${escapeHtml(csrf)}"><button type="submit" class="${buttonClass}">Terminar ${count === 1 ? "a sessão" : count === 0 ? "todas as sessões" : `as ${num(count)} sessões`}</button></form>`;
}

function sessionsCard(u: UserDetail, csrf: string, now: number): string {
  const s = u.sessions;
  const items: [string, string][] = [
    ["Sessões ativas", num(s.active)],
    [
      "Última entrada",
      s.lastCreatedAt === null
        ? DASH
        : `${escapeHtml(dateTimeLabel(s.lastCreatedAt))} <span class="muted">(${escapeHtml(agoLabel(s.lastCreatedAt, now))})</span>`,
    ],
    ["Sessão usada", dateOrDash(s.lastSeenAt)],
  ];
  const action =
    s.active === 0
      ? ""
      : `<div class="action">${endSessionsForm(u, csrf, "button button-secondary")}<p class="action-hint">A app pede para entrar de novo no próximo pedido. Os dados ficam.</p></div>`;
  return card({
    id: "ficha-sessoes",
    title: "Sessões",
    body: `${detailsGrid(items)}<p class="panel-sub">Sem IP nem dispositivo: as sessões não os guardam.</p>${action}`,
  });
}

function dangerCard(u: UserDetail): string {
  return card({
    id: "ficha-apagar",
    title: "Apagar a conta",
    body: `<p class="panel-sub">Apaga a conta e todos os dados no servidor, como o “Apagar conta” da app (a pedido da pessoa). Pede confirmação.</p><p class="action"><a class="button button-danger" href="${escapeHtml(actionHref(u.id, "apagar"))}">${icon("attention")}<span>Apagar conta…</span></a></p>`,
  });
}

/** The delete-health-data form (in management and in the detail page menu). */
function healthForm(u: UserDetail, csrf: string, buttonClass: string): string {
  return `<form method="post" action="${escapeHtml(actionHref(u.id, "saude"))}"><input type="hidden" name="${CSRF_FIELD}" value="${escapeHtml(csrf)}"><button type="submit" class="${buttonClass}">Apagar os dados de saúde</button></form>`;
}

function healthCard(u: UserDetail, csrf: string): string {
  const at = u.profile?.healthConsentAt ?? null;
  const body =
    at === null
      ? `<p class="panel-sub">${escapeHtml(healthLine(null))}: nada a apagar.</p>`
      : `<p class="panel-sub">${escapeHtml(healthLine(at))}. A pedido da pessoa, apaga o peso, as alergias e o consentimento, sem os mostrar e sem apagar a conta. A meta diária fica a que estava (passa a manual).</p><div class="action">${healthForm(u, csrf, "button button-secondary")}<p class="action-hint">Na app, a pessoa pode voltar a dar o consentimento nas preferências.</p></div>`;
  return card({ id: "ficha-saude", title: "Dados de saúde", body });
}

export function userPage({
  adminEmail,
  now,
  user,
  csrf,
  tab = "visao",
  notice = "",
}: {
  adminEmail: string;
  now: number;
  user: UserDetail;
  csrf: string;
  tab?: UserTab;
  notice?: string;
}): string {
  const menu: MenuItem[] = [
    ...(user.sessions.active > 0
      ? [{ kind: "form", html: endSessionsForm(user, csrf, "menu-item") } as const]
      : []),
    ...(user.profile?.healthConsentAt
      ? [{ kind: "form", html: healthForm(user, csrf, "menu-item") } as const]
      : []),
    { kind: "link", label: "Apagar conta…", href: actionHref(user.id, "apagar"), danger: true },
  ];
  const tabNav = tabs("Secções da ficha", [
    { label: "Visão geral", href: userHref(user.id), current: tab === "visao" },
    {
      label: "Dia e receitas",
      href: userHref(user.id, "dia"),
      current: tab === "dia",
      count: user.historyTotal,
    },
    { label: "Gestão", href: userHref(user.id, "gestao"), current: tab === "gestao" },
  ]);
  const content =
    tab === "dia"
      ? `<div class="grid grid-split">${dayCard(user, now)}
${historyCard(user)}</div>
${savedCard(user)}`
      : tab === "gestao"
        ? `<div class="grid grid-split">${sessionsCard(user, csrf, now)}
${healthCard(user, csrf)}</div>
${dangerCard(user)}`
        : `<div class="grid grid-split">${accountCard(user, now)}
${preferencesCard(user.profile)}</div>
${likedFoodsCard(user.profile)}`;
  return pageShell({
    title: user.name,
    section: "utilizadores",
    adminEmail,
    now,
    heading: user.name,
    leading: avatar(user.name, "large"),
    badges: onboardingPill(user.profile?.onboardedAt ?? null),
    sub: `${escapeHtml(user.email)} · conta criada a ${escapeHtml(dayLabel(user.createdAt, true))} · ${escapeHtml(providersText(user.providers.map((p) => p.id)))}`,
    about:
      "<p>Os dados de saúde (o peso e as alergias) nunca aparecem por pessoa: só se há dados guardados e desde quando há consentimento. A intensidade do treino também não aparece (com a meta, dava o peso).</p>",
    aside: `<a class="button button-secondary" href="/utilizadores">Todos os utilizadores</a>${moreMenu("ficha-acoes", "Ações da conta", menu)}`,
    notice,
    body: `${tabNav}
${content}`,
  });
}

export function deletePage({
  adminEmail,
  now,
  user,
  csrf,
  error = false,
}: {
  adminEmail: string;
  now: number;
  user: UserDetail;
  csrf: string;
  error?: boolean;
}): string {
  const errorId = "confirmar-erro";
  const what = [
    user.profile ? "o perfil (a meta e as preferências, incluindo os dados de saúde)" : "",
    user.planItems > 0
      ? `o dia guardado (${counted(user.planItems, "alimento", "alimentos")})`
      : "",
    counted(user.savedTotal, "receita guardada", "receitas guardadas"),
    counted(user.sessions.active, "sessão", "sessões"),
    user.providers.length > 0
      ? `as formas de entrar (${providersText(user.providers.map((p) => p.id))})`
      : "",
  ].filter(Boolean);
  return pageShell({
    title: `Apagar ${user.name}`,
    section: "utilizadores",
    adminEmail,
    now,
    heading: `Apagar a conta de ${user.name}`,
    crumbs: [{ label: user.name, href: userHref(user.id) }],
    crumb: "Apagar conta",
    body: `<section class="card confirm" aria-labelledby="apagar-titulo">
<h2 id="apagar-titulo" class="confirm-title">${icon("attention")}<span>Isto não dá para desfazer</span></h2>
<p>Apaga a conta de <strong>${escapeHtml(user.email)}</strong> e tudo o que está no servidor: ${escapeHtml(what.join(", "))}.</p>
<p class="panel-sub">As receitas geradas ficam (não têm dono). Numa conta da Apple, a ligação ao Apple ID fica até a pessoa a tirar nas definições do iPhone (a revogação só a app a faz, com o segredo do Better Auth). Os contadores das quotas não se ligam à pessoa e o cron apaga-os em 2 dias. As cópias do Time Travel da D1 expiram em até 30 dias.</p>
<form class="action" method="post" action="${escapeHtml(actionHref(user.id, "apagar"))}">
<input type="hidden" name="${CSRF_FIELD}" value="${escapeHtml(csrf)}">
<label for="confirmar">Para confirmar, escreve o email da conta</label>
<input id="confirmar" name="confirmar" type="text" autocomplete="off" spellcheck="false" required${error ? ` aria-invalid="true" aria-describedby="${errorId}"` : ""}>
${error ? `<p class="field-error" id="${errorId}">O email não é o desta conta. Nada foi apagado.</p>` : ""}
<div class="action-row"><button type="submit" class="button button-danger">${icon("attention")}<span>Apagar conta e dados</span></button><a class="link-button" href="${escapeHtml(userHref(user.id))}">Cancelar</a></div>
</form>
</section>`,
  });
}
