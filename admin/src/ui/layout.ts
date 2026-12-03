import { icon, type IconName } from "./charts";
import { FAVICON_SVG } from "./favicon";
import { timeLabel } from "../format";
import { escapeHtml } from "./html";
import { MIN_GROUP } from "../privacy";
import { alertBanner, avatar } from "./components";

/**
 * The page frame, rendered on the server: no JavaScript and no inline styles (the CSP rejects
 * them). As in the Rejection Quest back office, a sidebar (the brand, the sections with icons and
 * who signed in, with their menu) and, next to it, the content, with a bar stuck to the top (the
 * breadcrumb and the read time), the page title and the footer stating what the back office shows
 * and doesn't show. On mobile and tablet, the sidebar opens as a drawer from the top bar's button
 * (the HTML `popover` attribute).
 */

export type Section = "painel" | "utilizadores" | "receitas" | "alimentos";

const SECTIONS: Record<Section, { label: string; href: string; icon: IconName }> = {
  painel: { label: "Painel", href: "/", icon: "panel" },
  utilizadores: { label: "Utilizadores", href: "/utilizadores", icon: "users" },
  receitas: { label: "Receitas", href: "/receitas", icon: "recipe" },
  alimentos: { label: "Alimentos", href: "/alimentos", icon: "food" },
};

/** The sidebar sections: the dashboard on its own at the top and the others in named groups. */
const NAV_GROUPS: readonly { id: string; label: string | null; sections: readonly Section[] }[] = [
  { id: "geral", label: null, sections: ["painel"] },
  { id: "contas", label: "Contas", sections: ["utilizadores"] },
  { id: "conteudo", label: "Conteúdo", sections: ["receitas", "alimentos"] },
];

/** The logo: the app icon (the same as the tab's), decorative next to the name. */
const BRAND_MARK = FAVICON_SVG.trim().replace(
  "<svg ",
  '<svg class="brand-mark" aria-hidden="true" focusable="false" ',
);

export function document(title: string, body: string): string {
  return `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
${body}
</body>
</html>
`;
}

/** A message-only page (no access, not configured, not found, error). */
export function messagePage(title: string, text: string): string {
  return document(
    `${title} · Backoffice`,
    `<main class="message"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p></main>`,
  );
}

/** A notice at the top of the page, after an action (role="status": screen readers read it). */
export function flash(text: string): string {
  return alertBanner(text, "", "ok", { live: true });
}

export interface ShellOptions {
  /** The browser tab title. */
  title: string;
  section: Section;
  adminEmail: string;
  now: number;
  /** The page title (h1). */
  heading: string;
  /** A line below the title (already escaped HTML). */
  sub?: string;
  /** What explains the page's data, opened on demand (already escaped HTML). */
  about?: string;
  /** Breadcrumbs between the section and this page (e.g. the detail page before the delete). */
  crumbs?: readonly { label: string; href: string }[];
  /** The page's own name in the breadcrumb, if it isn't the title (e.g. "Apagar conta"). */
  crumb?: string;
  /** Lists: the content takes the full width, for wide tables. */
  wide?: boolean;
  /** Left of the title: a detail page's initial (prebuilt HTML). */
  leading?: string;
  /** Next to the title: a detail page's status pills (prebuilt HTML). */
  badges?: string;
  /** Right of the title: the page's buttons and menu (prebuilt HTML). */
  aside?: string;
  /** A notice after an action (flash). */
  notice?: string;
  body: string;
}

/** The breadcrumb in the top bar: the dashboard, the section, anything in between and the page. */
function trail(
  section: Section,
  heading: string,
  crumbs: readonly { label: string; href: string }[],
  crumb: string | undefined,
): string {
  const links: { label: string; href: string }[] = [];
  if (section !== "painel") links.push({ label: "Painel", href: "/" });
  const top = SECTIONS[section];
  const here = crumb ?? heading;
  if (here !== top.label) links.push({ label: top.label, href: top.href });
  links.push(...crumbs);
  const items = links
    .map((c) => `<li><a href="${escapeHtml(c.href)}">${escapeHtml(c.label)}</a></li>`)
    .join("");
  return `<nav class="crumbs" aria-label="Caminho"><ol>${items}<li><span aria-current="page">${escapeHtml(here)}</span></li></ol></nav>`;
}

/** Who signed in, at the bottom of the sidebar, with the account menu. */
function account(adminEmail: string): string {
  const local = adminEmail === "local";
  const name = local ? "Local (sem Access)" : adminEmail;
  const items = [
    `<p class="menu-label">${local ? "Local, sem o Cloudflare Access" : `Entraste como ${escapeHtml(adminEmail)}`}</p>`,
    `<a class="menu-item" href="#rodape">O que o backoffice mostra</a>`,
    // Ending the Access session (on the same domain): locally there's no session to end
    local
      ? ""
      : `<a class="menu-item" href="/cdn-cgi/access/logout">${icon("logout")}<span>Terminar sessão</span></a>`,
  ].join("");
  return `<div class="account">
<button type="button" class="account-button" popovertarget="conta-menu">${avatar(local ? "L" : adminEmail)}<span class="account-text"><span class="account-name">${escapeHtml(name)}</span><span class="account-sub">${local ? "Desenvolvimento" : "Cloudflare Access"}</span></span>${icon("chevrons")}</button>
<div class="menu account-menu" id="conta-menu" popover>${items}</div>
</div>`;
}

const FOOTER = `<footer class="foot" id="rodape"><details><summary>O que o backoffice mostra e não mostra</summary><p>Contas, preferências, receitas e números do serviço, para o gerir e dar apoio. Os dados de saúde (o peso e as alergias) nunca aparecem por pessoa: a ficha diz só se há dados de saúde guardados e desde quando há consentimento. As alergias só aparecem no Painel, em contagens por alergénio, e só a partir de ${MIN_GROUP} pessoas (abaixo disso, “&lt;${MIN_GROUP}”). A intensidade do treino também não aparece na ficha (com a meta, dava o peso). As sessões não guardam IP nem dispositivo. Horas, dias e semanas (de segunda a domingo) em UTC.</p></details></footer>`;

export function pageShell({
  title,
  section,
  adminEmail,
  now,
  heading,
  sub = "",
  about = "",
  crumbs = [],
  crumb,
  wide = false,
  leading = "",
  badges = "",
  aside = "",
  notice = "",
  body,
}: ShellOptions): string {
  const aboutBlock = about
    ? `<details class="about"><summary>Sobre estes dados</summary><div class="about-body">${about}</div></details>`
    : "";
  const iso = `${new Date(now).toISOString().slice(0, 16)}Z`;
  const groups = NAV_GROUPS.map((group) => {
    const items = group.sections
      .map((id) => {
        const s = SECTIONS[id];
        const inner = `${icon(s.icon)}<span>${escapeHtml(s.label)}</span>`;
        return id === section
          ? `<li><a href="${s.href}" aria-current="page">${inner}</a></li>`
          : `<li><a href="${s.href}">${inner}</a></li>`;
      })
      .join("");
    return group.label === null
      ? `<div class="nav-group"><ul>${items}</ul></div>`
      : `<div class="nav-group"><p class="nav-label" id="nav-${group.id}">${escapeHtml(group.label)}</p><ul aria-labelledby="nav-${group.id}">${items}</ul></div>`;
  }).join("");
  const titleRow = badges
    ? `<div class="title-row"><h1>${escapeHtml(heading)}</h1>${badges}</div>`
    : `<h1>${escapeHtml(heading)}</h1>`;
  return document(
    `${title} · Backoffice · Protein Plate`,
    `<a class="skip" href="#conteudo">Saltar para o conteúdo</a>
<div class="shell">
<div class="sidebar" id="barra" popover>
<div class="sidebar-head"><a href="/" class="brand">${BRAND_MARK}<span class="brand-text"><span class="brand-name">Protein Plate</span><span class="brand-sub">Backoffice</span></span></a><button type="button" class="icon-button sidebar-close" popovertarget="barra" popovertargetaction="hide" aria-label="Fechar o menu">${icon("close")}</button></div>
<nav class="nav" aria-label="Secções do backoffice">${groups}</nav>
${account(adminEmail)}
</div>
<div class="inset">
<header class="topbar">
<button type="button" class="icon-button topbar-menu" popovertarget="barra" aria-label="Abrir o menu">${icon("menu")}</button>
${trail(section, heading, crumbs, crumb)}
<p class="topbar-meta"><time datetime="${iso}">Lido às ${timeLabel(now)} UTC</time></p>
</header>
<main id="conteudo" tabindex="-1" class="content${wide ? " content-wide" : ""}">
<div class="page-head">${leading}<div class="page-title">${titleRow}${sub ? `<p class="page-sub">${sub}</p>` : ""}${aboutBlock}</div>${aside ? `<div class="page-actions">${aside}</div>` : ""}</div>
${notice}
${body}
${FOOTER}
</main>
</div>
</div>`,
  );
}
