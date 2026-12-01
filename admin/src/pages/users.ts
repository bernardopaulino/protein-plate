import { agoLabel, counted, dateTimeLabel, dayLabel, num } from "../format";
import { escapeHtml } from "../ui/html";
import { providerLabel } from "../labels";
import { pageShell } from "../ui/layout";
import {
  QUERY_MAX_CHARS,
  USERS_PAGE_SIZE,
  type UserList,
  type UserListParams,
  type UserSort,
} from "../data/users";
import {
  DASH,
  avatar,
  emptyState,
  moreMenu,
  pager,
  pill,
  searchField,
  sortHeader,
  tableScroll,
  toolbar,
  type MenuItem,
} from "../ui/components";

/** Os separadores da ficha (?separador=): a visão geral, o dia e as receitas, e a gestão. */
export const USER_TABS = ["visao", "dia", "gestao"] as const;
export type UserTab = (typeof USER_TABS)[number];

export function parseUserTab(value: string | undefined): UserTab {
  return USER_TABS.find((t) => t === value) ?? "visao";
}

/**
 * As páginas das contas: a lista (pesquisa, ordem pela data e páginas), a ficha de cada pessoa
 * e a confirmação do apagar. A ficha nunca mostra o peso nem as alergias (privacy.ts).
 */

/** O endereço da lista com estes parâmetros (os valores por omissão não aparecem). */
export function usersHref(params: Partial<UserListParams>): string {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.sort && params.sort !== "recentes") query.set("ordem", params.sort);
  if (params.page && params.page > 1) query.set("pagina", String(params.page));
  const text = query.toString();
  return text ? `/utilizadores?${text}` : "/utilizadores";
}

export function userHref(id: string, tab: UserTab = "visao"): string {
  const base = `/utilizadores/${encodeURIComponent(id)}`;
  return tab === "visao" ? base : `${base}?separador=${tab}`;
}

/** O endereço das ações (POST) de uma conta. */
export const actionHref = (id: string, action: string) =>
  `/utilizadores/${encodeURIComponent(id)}/${action}`;

export const timeAgo = (ms: number | null, now: number) =>
  ms === null
    ? DASH
    : `<time datetime="${new Date(ms).toISOString()}" title="${escapeHtml(dateTimeLabel(ms))} UTC">${escapeHtml(agoLabel(ms, now))}</time>`;

export const onboardingPill = (at: number | null) =>
  at === null ? pill("Onboarding por fazer", "quiet") : pill("Onboarding feito", "ok");

export const providersText = (ids: readonly string[]) => ids.map(providerLabel).join(", ") || "—";

const SORT_CAPTION: Record<UserSort, string> = {
  recentes: "das mais recentes",
  antigas: "das mais antigas",
  atividade: "da atividade mais recente",
  receitas: "das que pediram mais receitas",
};

export function usersPage({
  adminEmail,
  now,
  list,
  params,
  notice = "",
}: {
  adminEmail: string;
  now: number;
  list: UserList;
  params: UserListParams;
  notice?: string;
}): string {
  const first = (list.page - 1) * USERS_PAGE_SIZE + 1;
  const last = first + list.items.length - 1;
  const count =
    list.total === 0
      ? ""
      : `${list.pages > 1 ? `${num(first)}–${num(last)} de ` : ""}${counted(list.total, "conta", "contas")}${params.q ? ` com “${escapeHtml(params.q)}”` : ""}`;
  const filters = toolbar({
    action: "/utilizadores",
    fields: [searchField("Procurar por nome, email ou ID", params.q, QUERY_MAX_CHARS)],
    submit: "Procurar",
    clear: params.q !== "" || params.sort !== "recentes" ? "/utilizadores" : undefined,
    hidden: params.sort === "recentes" ? [] : [{ name: "ordem", value: params.sort }],
    count,
  });
  const rows = list.items
    .map((u, i) => {
      const menu: MenuItem[] = [
        { kind: "link", label: "Abrir a ficha", href: userHref(u.id) },
        { kind: "link", label: "Dia e receitas", href: userHref(u.id, "dia") },
        { kind: "link", label: "Gestão", href: userHref(u.id, "gestao") },
        { kind: "link", label: "Apagar conta…", href: actionHref(u.id, "apagar"), danger: true },
      ];
      return `<tr>
<th scope="row"><a class="person" href="${escapeHtml(userHref(u.id))}">${avatar(u.name)}<span class="person-text"><span class="person-name">${escapeHtml(u.name)}</span><span class="person-email">${escapeHtml(u.email)}</span></span></a></th>
<td>${escapeHtml(dayLabel(u.createdAt, true))}</td>
<td>${escapeHtml(providersText(u.providers))}</td>
<td>${onboardingPill(u.onboardedAt)}</td>
<td class="num">${u.requestedRecipes === 0 ? DASH : num(u.requestedRecipes)}</td>
<td class="num">${u.savedRecipes === 0 ? DASH : num(u.savedRecipes)}</td>
<td>${timeAgo(u.lastActiveAt, now)}</td>
<td class="row-menu">${moreMenu(`linha-${i}`, `Ações para ${u.name}`, menu)}</td>
</tr>`;
    })
    .join("");
  const byDate = params.sort === "recentes" || params.sort === "antigas";
  const nextDate: UserSort = params.sort === "recentes" ? "antigas" : "recentes";
  const head = `<thead><tr><th scope="col">Pessoa</th>${sortHeader("Criada", usersHref({ q: params.q, sort: nextDate }), byDate, { ascending: params.sort === "antigas" })}<th scope="col">Entra com</th><th scope="col">Onboarding</th>${sortHeader("Receitas pedidas", usersHref({ q: params.q, sort: "receitas" }), params.sort === "receitas", { numeric: true })}<th scope="col" class="num">Guardadas</th>${sortHeader("Última atividade", usersHref({ q: params.q, sort: "atividade" }), params.sort === "atividade")}<th scope="col"><span class="visually-hidden">Ações</span></th></tr></thead>`;
  const table =
    list.items.length === 0
      ? params.q
        ? emptyState(
            "users",
            "Nenhuma conta encontrada",
            "Nenhuma conta com esse nome, email ou ID.",
          )
        : emptyState("users", "Ainda sem contas", "Aparecem aqui quando alguém criar conta na app.")
      : tableScroll(
          "Contas",
          `<table class="list wide"><caption class="visually-hidden">Contas, ${SORT_CAPTION[params.sort]}</caption>${head}<tbody>${rows}</tbody></table>`,
        );
  return pageShell({
    title: "Utilizadores",
    section: "utilizadores",
    adminEmail,
    now,
    heading: "Utilizadores",
    sub: "As contas, para dar apoio e gerir o serviço.",
    about:
      "<p>A pesquisa procura parte do nome ou do email (o % e o _ contam como texto) ou o ID exato. “Receitas pedidas” conta as novas e as da cache. A “Última atividade” é a última coisa feita na app (entrar, pedir ou guardar uma receita, mudar o dia ou as preferências). A ficha de cada pessoa nunca mostra o peso nem as alergias.</p>",
    wide: true,
    notice,
    body: `${filters}
<section class="card card-flush" aria-label="Lista de contas">${table}</section>
${pager(list.page, list.pages, (page) => usersHref({ ...params, page }))}`,
  });
}

export const dateOrDash = (ms: number | null) =>
  ms === null ? DASH : escapeHtml(dateTimeLabel(ms));
