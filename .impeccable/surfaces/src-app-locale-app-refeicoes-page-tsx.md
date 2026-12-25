---
version: 3
slug: "src-app-locale-app-refeicoes-page-tsx"
primary_target: "src/app/[locale]/(app)/refeicoes/page.tsx"
related_targets: ["src/features/meals/meals-view.tsx","src/features/meals/meal-section.tsx","src/features/meals/meal-panels.tsx","src/components/layout/main-nav.tsx"]
---

# Refeições (o que vais comer)

## Scope

"Refeições" (`/refeicoes`). Tarefa: ver o que comer em cada refeição, ajustar meias porções, gerar a receita com esses alimentos ou voltar a eles. É o único ecrã da app no dia a dia, sobretudo no telemóvel, e o ecrã de partida da app mobile. Substitui o "Hoje" (24/12/2026) e as "Receitas".

Decisões do Bernardo (25/12/2026): juntar os dois ecrãs num só, sem barra de navegação (versão B da maquete); o Perfil é um ícone no bloco verde; um prato pequeno por refeição e por receita.

## Direction contract

THESIS: Uma pergunta, uma resposta por refeição. O número está ao serviço da comida, não ao contrário.

OWN-WORLD: O verde-escuro e o creme do logótipo num só bloco; neutros e filetes no resto; Geist com números tabulares; o prato com a peça da página inicial.

STORY: Lê a frase; toca numa refeição; ajusta ou gera a receita; a linha e a frase mudam ali mesmo.

FIRST VIEWPORT: Telemóvel: o bloco verde de borda a borda (título, opções, Perfil, pergunta, frase) e as refeições logo por baixo. Desktop: o bloco e as receitas à esquerda, as refeições à direita.

FORM: Interação assinatura: a refeição abre no próprio sítio e a receita toma o lugar dos alimentos. Nada aparece por cima do que se está a tocar.

## Notes

- Uma só ação principal por refeição: "Gerar receita" ou "Ver receita".
- Sem barra, sem anel, sem "Meta atingida": é um plano, não um registo.
