---
version: 2
slug: "src-app-locale-app-o-meu-dia-page-tsx"
primary_target: "src/app/[locale]/(app)/o-meu-dia/page.tsx"
related_targets: ["src/features/day/day-view.tsx","src/components/protein/day-total.tsx","src/components/layout/main-nav.tsx"]
---

# Hoje (um número e as refeições)

## Scope

"Hoje" (`/o-meu-dia`). Tarefa: ver num relance quanto falta, abrir uma refeição, ajustar meias porções, juntar um alimento ou aceitar uma sugestão. Usa-se várias vezes por dia, sobretudo no telemóvel, e é o ecrã de partida da app mobile. Substitui a "Mesa de trabalho" de 3/12/2026.

Decisões do Bernardo (24/12/2026): simplificar ao máximo; um só número principal, menos caixas, sem rodapé do site dentro da app. Estilo aprovado e levado às Receitas, à página da receita e ao Perfil (`ScreenHero` em cima, linhas por baixo).

## Direction contract

THESIS: O dia é um número. Tudo o resto são linhas que se abrem quando são precisas.

OWN-WORLD: O verde-escuro e o creme do logótipo num só bloco; neutros e filetes no resto; Geist com números tabulares.

STORY: Vê quanto falta; toca na refeição; ajusta; o número e a barra mudam ao mesmo tempo.

FIRST VIEWPORT: Telemóvel: o bloco verde de borda a borda (título, opções, número a 5,5rem, barra, mensagem) e as refeições por baixo. Desktop: o bloco à esquerda, as refeições à direita.

FORM: Interação assinatura: a linha da refeição abre no próprio sítio. Nada aparece por cima do que se está a tocar.

## Notes

- Os separadores são Hoje, Receitas e Perfil; os alimentos escolhem-se aqui, na folha de cada refeição.
