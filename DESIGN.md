---
name: Protein Plate
description: Proteína sem dieta. / Protein without the diet.
colors:
  primary: "#1f6b45"
  on-primary: "#ffffff"
  primary-soft: "#e7f0ea"
  accent: "#e6dcc3"
  ink-on-accent: "#1f1b16"
  bg: "#f7f7f5"
  surface: "#ffffff"
  text: "#1a1a18"
  text-muted: "#5c5c57"
  track: "#e8e8e4"
  border: "#e2e2dd"
  danger: "#b3261e"
  hero: "#14402b"
  on-hero: "#f7f7f5"
  hero-muted: "#bcd2c4"
  meal-pequeno-almoco: "#9fc3ad"
  meal-meio-da-manha: "#cfe0d5"
  meal-almoco: "#1f6b45"
  meal-lanche: "#6f9e82"
  meal-jantar: "#123f29"
  meal-ceia: "#bdbdb6"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(3.25rem, 1.6rem + 5.2vw, 6rem)"
    fontWeight: 600
    lineHeight: 0.92
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  number:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
rounded:
  control: "0.5rem"
  card: "0.75rem"
  circle: "9999px"
spacing:
  gutter-sm: "16px"
  gutter-md: "24px"
  gutter-lg: "32px"
  row: "12px"
  section: "96px"
  section-lg: "128px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "44px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  option-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  option-card-selected:
    backgroundColor: "{colors.primary-soft}"
  screen-hero:
    backgroundColor: "{colors.hero}"
    textColor: "{colors.on-hero}"
    rounded: "{rounded.card}"
    padding: "28px"
---

# Design System: Protein Plate

## Overview

**Creative North Star: "Calmo e centrado nos dados"** (redesign de 18/12/2026, que substitui a "Roda dos Alimentos" de 6/11/2026).

O produto é uma ferramenta: a pessoa vem ver o que vai comer e quanta proteína isso dá. Por isso, os números mandam e o resto recua. Base neutra quase branca, um só verde sóbrio para ação e progresso, uma só família tipográfica (Geist) com números tabulares, cantos discretos, nada de ilustrações além de um prato pequeno por refeição e por receita. Nas "Refeições" (25/12/2026), um só bloco verde-escuro pergunta "O que vais comer?" e diz numa frase o que as refeições dão juntas; o resto são linhas. A roda fica no logótipo e na página inicial. O único momento ilustrado é o prato 3D da página inicial no desktop.

O que saiu e porquê: os emoji 3D (Fluent), o creme e o amarelo-gema, a Bricolage Grotesque, as pílulas com sombra e os saltos ao toque liam-se como um produto infantil. A roda decorativa em "Entrar", na faixa final e com alimentos dentro das fatias, e o prato 3D no dia e no detalhe, competiam com os números.

**Key Characteristics:**
- O número de proteína é o herói: grande, tabular, com o "g" mais pequeno e apagado.
- Neutros com um só verde; as refeições numa escala sóbria desse verde e de cinzentos.
- Ícones de linha (Lucide, traço 1,75) em vez de ilustrações; um prato de 52 px (`Plate`, igual nos dois modos) com o alimento principal em cada refeição e receita; listas de alimentos só com texto e números.
- Plano: filetes em vez de sombras; controlos a 8 px, contentores a 12 px.
- Zero culpa visual: nunca vermelho ligado à nutrição.

## Colors

Os valores do frontmatter são os do modo claro; o escuro está em `src/app/globals.css` (segue o sistema; `.dark`/`.light` forçam).

- **Primary** (`#1f6b45`): ações principais, progresso, "Meta atingida", foco do teclado, `accent-color`. O único verde de texto.
- **Primary soft**: fundo da linha aberta, do separador ativo e dos ícones de secção; hover de botões secundários.
- **Hero** (`#14402b`): o bloco do topo, um por ecrã, verde-escuro nos dois modos, com `on-hero` e `hero-muted` por cima.
- **Accent** (`#e6dcc3`, claro nos dois modos): só fundo, com a tinta fixa por cima. A etiqueta pré/pós-treino e a escolha ativa sobre o `hero`.
- **Fatias de refeição** (`--meal-*`): uma por refeição, escala sóbria do verde e de cinzentos; pintam os `MealGlyph` e as fatias do prato 3D.
- **Neutros:** `bg` (fundo), `surface` (painéis e controlos), `text`, `text-muted` (porções, unidades, legendas), `track` (pistas por encher), `border` (o único filete).
- **Danger:** só erros técnicos.

### Named Rules
**The Um Verde Rule.** Há uma cor de marca. Fatias e acento são fundo ou traço, nunca texto.

**The Zero Culpa Rule.** Abaixo da meta, a frase diz o que as refeições dão ("dão 141 g dos teus 160 g") e a linha "faltam X g", em tinta normal; quando chegam lá, "chegam aos teus 160 g". Nunca "Meta atingida": é um plano, não um registo. Nada nutricional fica vermelho.

## Typography

**Geist** para tudo (títulos, texto e números), com `tabular-nums` nos números e nos campos. Títulos em 600 com tracking −0,025em e `text-wrap: balance`; parágrafos `pretty`.

- **Display** (600, até 6rem): só o título da página inicial.
- **Headline** (600, 2–2,75rem): títulos de secção públicos. **Title** (600): títulos de página da app, refeições, painéis.
- **Number** (`ProteinNumber`, 700, tabular): de 1rem nas listas a 5,5rem num bloco verde (600); o "g" a 0,55em em muted.
- **Body** 1rem/1,5; **Label** 600 a 0,875rem (botões pequenos, chips, navegação). Sem maiúsculas nem eyebrows.

## Layout

Igual ao anterior (é a parte que funcionava): contentor até 80rem (90rem desde 1536 px), margens 16/24/32 px; as "Refeições" têm uma coluna no telemóvel, com o bloco verde de borda a borda no lugar do cabeçalho e sem barra de navegação, e duas a partir de 1024 px (o bloco e as receitas; as refeições); formulário de boas-vindas e textos legais numa coluna centrada, em modo de foco (sem navegação nem rodapé no formulário). Alvo mínimo 44 px; sem scroll horizontal de 320 a 2560 px.

## Elevation & Depth

Plano. A profundidade vem de `surface` sobre `bg` e do filete. Sem sombras em botões, cartões, listas ou painéis. A única profundidade real é o prato 3D da página inicial (e a roda SVG inclinada que o antecede).

## Shapes

- **Controlos** (botões, chips, campos, seletores, alternadores, stepper): 8 px (`rounded-control`).
- **Contentores** (painéis, cartões de opção, avisos, folhas inferiores): 12 px (`rounded-card`).
- **Círculos** só para o que é redondo por natureza: pontos, pratos, marcas de seleção.
- Foco: contorno de 3 px `primary` com 2 px de afastamento.

## Components

- **Buttons:** primário verde cheio, sem sombra nem deslocamento (hover clareia); secundário `surface` com filete; suave (`primary-soft`), ghost e link.
- **Chips e alternadores:** 44 px, `surface` com filete; selecionado em `primary` cheio.
- **OptionCard** (formulário, cozinha): `surface` com filete fino, ícone de linha num quadrado `bg` de 40 px; selecionado com borda e fundo `primary-soft` e o ícone em verde. Sem molas nem brilho.
- **Listas:** linhas com filetes; nome 600, porção em muted e o `ProteinNumber` à direita. Sem imagens.
- **UiIcon** (`src/components/ui-icon.tsx`): o mapa único de ícones (refeições, intensidade, dietas, alergénios, equipamento, grupos), tipado pelas chaves.
- **ScreenHero:** o bloco `hero` no topo de cada ecrã da app: no telemóvel de borda a borda, no lugar do cabeçalho (no catálogo e no alimento, que são públicos, por baixo dele); desde 768 px, um cartão. Leva o título (1,25rem) e uma só coisa: a frase, o número ou a ação do ecrã.
- **HeroChoices:** uma escolha entre poucas em cima do bloco `hero` (o grupo no catálogo, a porção no alimento): `hero-track`, a escolhida em `accent`; quebram linha, nunca deslizam.
- **Refeição** (`MealSection`): o prato, o nome, o que leva e a proteína; abre no próprio sítio, sem caixa, com os alimentos ou com a receita, e uma só ação principal ("Gerar receita" ou "Ver receita").
- **Folha inferior** (`BottomSheet`): `surface`, 12 px; adicionar alimento, opções, ajustar a receita e mudar uma preferência.
- **A Roda** (SVG): só na página inicial, fatias de cor lisa com o nome no aro; no desktop dá lugar ao prato 3D. Os alimentos do prato têm a paleta do Kenney recolorida nos tons da marca (`scripts/assets/brand-food-texture.ts`): quentes puxados ao acento, verdes ao verde da marca, e azuis, roxos e rosas trocados pela escala creme-verde das refeições.
- **Movimento:** curto e funcional (150–250 ms com `--ease-out`); na página inicial o scroll gira a roda. `prefers-reduced-motion` desliga tudo.

## Do's and Don'ts

### Do:
- **Do** deixar o número liderar: `ProteinNumber`, tabular, com a unidade apagada.
- **Do** usar o verde só para ação e progresso, e as fatias só em glyphs.
- **Do** usar `UiIcon` (linha, muted) quando um ícone ajuda a ler uma opção; nada quando não ajuda.
- **Do** separar com filetes e dar cor a um só bloco por ecrã, o do número.
- **Do** manter 8 px nos controlos e 12 px nos contentores.

### Don't:
- **Don't** pôr ilustrações, emoji ou modelos 3D fora do prato da página inicial e do `Plate` das refeições e receitas; nunca um prato com um alimento que não está lá.
- **Don't** usar sombras, saltos ou molas em botões e cartões.
- **Don't** usar vermelho ou "falhaste" ligados à nutrição.
- **Don't** pôr texto sobre uma fatia nem usar `accent` ou `--meal-*` como cor de texto.
- **Don't** juntar uma segunda família tipográfica.
