---
version: 1
slug: "src-app-locale-app-o-meu-dia-page-tsx"
primary_target: "src/app/[locale]/(app)/o-meu-dia/page.tsx"
related_targets: ["src/features/day/day-view.tsx","src/components/layout/main-nav.tsx","src/app/[locale]/(app)/alimentos/page.tsx","src/app/[locale]/(app)/receitas/page.tsx"]
---

# Hoje e navegação da app (agenda compacta, Mesa de trabalho)

## Scope

"O meu dia" (Operate) e a navegação da app: três separadores, Hoje (`/o-meu-dia`), Explorar (`/alimentos` e `/receitas`, com o alternador Alimentos | Receitas no topo) e Perfil (`/conta`). Barra inferior no telemóvel, barra superior no desktop. Mantêm-se o mundo da Roda (DESIGN.md), as rotas, a copy e o comportamento do dia (gravação, conflito, dia exemplo, calorias).

Tarefa: ver num relance quanto falta e em que refeição, abrir essa refeição, ajustar meias porções, juntar um alimento ou aceitar uma sugestão. Usa-se várias vezes por dia, sobretudo no telemóvel.

Decisões do Bernardo (3/12/2026): prato 3D no painel lateral do desktop, por baixo do anel, e atrás de "Ver o prato" no cabeçalho do telemóvel; à vista sem abrir nada: a proteína de cada refeição contra a meta dela, o resumo dos alimentos e "Para fechar a meta"; Explorar com o alternador no topo.

## Direction contract

THESIS: O dia é uma mesa de trabalho: a agenda, a refeição aberta e o anel do dia lado a lado, para ajustar sem perder o resto de vista. Recusa a pilha de cartões de refeição com um stepper em cada alimento.

OWN-WORLD: O mundo da Roda: creme, verdes e amarelos do anel, Bricolage nos números, Figtree no texto, pílulas e filetes. Cada refeição tem um anel pequeno na cor da sua fatia, que enche até à meta dela; o anel do dia é o aro, com um arco por refeição; a refeição aberta é o único painel branco.

STORY: Vê quanto falta e onde; abre a refeição que o resolve; ajusta meias porções ou aceita a sugestão; o anel dessa refeição e o do dia enchem ao mesmo tempo.

FIRST VIEWPORT: Desktop a partir de 1280 px: barra superior com o logótipo e Hoje, Explorar, Perfil; "O meu dia" com o estado de gravação e Calorias. Três colunas: a agenda (linhas de 76 px: anel de 44 px, nome, resumo dos alimentos, "18 g de 36 g") com "Para fechar a meta" por baixo; ao meio, o painel branco da refeição aberta (porções com stepper, Adicionar alimento, Cozinhar isto); à direita, fixo, o anel do dia de 200 px com o número, "Faltam X g" e o prato 3D. Entre 1024 e 1279 px a refeição abre numa folha. Telemóvel: cabeçalho fixo com o anel de 40 px, o número, a mensagem e "Ver o prato"; a agenda; tocar numa linha abre a refeição numa folha inferior.

FORM: Mesa de trabalho, posição 6 de 7 da lista ordenada (o lead da roll, escolhido pelo Bernardo). Interação assinatura: tocar numa linha acende-a e abre a refeição no painel (folha no telemóvel); os anéis enchem com a curva --ease-out em 250 ms. seed:8a32c3ed2236cfaa

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- O Explorar não tem página própria: o separador aponta para `/alimentos` e fica ativo também em `/receitas`.
