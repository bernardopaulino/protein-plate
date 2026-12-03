---
name: Protein Plate
description: Proteína sem dieta. / Protein without the diet.
colors:
  primary: "#2f6b3a"
  on-primary: "#ffffff"
  primary-soft: "#e3efe2"
  accent: "#f2b33d"
  ink-on-accent: "#1f1b16"
  bg: "#fbf8f3"
  surface: "#ffffff"
  text: "#1f1b16"
  text-muted: "#6b6258"
  track: "#eae3d8"
  border: "#e3d9cb"
  danger: "#b3261e"
  meal-pequeno-almoco: "#f2b33d"
  meal-meio-da-manha: "#f6d48c"
  meal-almoco: "#2f6b3a"
  meal-lanche: "#8fbf91"
  meal-jantar: "#1e4a27"
  meal-ceia: "#d6c9b4"
typography:
  display:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(3.25rem, 1.6rem + 5.2vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  number:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  body:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-lead:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
rounded:
  pill: "9999px"
  field: "1rem"
  card: "1.25rem"
  panel: "1.75rem"
  band: "2.5rem"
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
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-primary-lg:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    padding: "0 28px"
    height: "52px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.primary-soft}"
  button-soft:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  badge-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink-on-accent}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  progress-ring:
    backgroundColor: "{colors.track}"
    rounded: "{rounded.pill}"
    size: "44px"
  progress-ring-reached:
    backgroundColor: "{colors.accent}"
  day-ring:
    backgroundColor: "{colors.track}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    size: "208px"
  meal-row:
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
    padding: "12px"
    height: "76px"
  meal-row-selected:
    backgroundColor: "{colors.primary-soft}"
  meal-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "20px"
  close-goal-callout:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
    padding: "16px"
  suggestion-add:
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    size: "36px"
  explore-switch:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "4px"
  explore-switch-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  search-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    height: "52px"
  closing-band:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.band}"
    padding: "80px 48px"
---

# Design System: Protein Plate

## Overview

**Creative North Star: "A Roda dos Alimentos"**

O dia é uma roda que se completa. Cada refeição é um setor da Roda dos Alimentos que se aprende na escola, pela ordem do dia a começar no topo; a meta de proteína é o aro cheio; o anel do logótipo (verde com um quarto amarelo) já é essa roda. Tudo o resto deriva daí: a cor de cada refeição é uma fatia, o progresso é sempre um anel que enche a partir do topo (o do dia com um arco por refeição, o de cada refeição na cor da sua fatia), a navegação e os passos marcam-se com uma fatia pequena acesa.

O mundo é "cozinha, não ginásio": fundo creme quente, verdes e amarelos tirados do anel, comida ilustrada em 3D dentro dos setores e um número de proteína grande e tabular como assinatura. A densidade é calma: listas com filetes em vez de caixas, uma só borda fina, pílulas para tudo o que se carrega. As páginas públicas (início, alimentos, detalhe, entrar) mostram o mundo em grande, com a roda inclinada a sangrar pela borda do ecrã; a app (Hoje, Explorar, Perfil) usa o mesmo sistema mais contido, em modo de trabalho: linhas e anéis pequenos sobre o creme, e um só painel branco onde se mexe.

O movimento tem uma só gramática: rotação em torno de um centro, varrimento dos setores e dos anéis, números que contam, sempre com a mesma curva. O HTML é a fonte de verdade; a roda, os anéis, o prato 3D e o movimento ilustram e são decorativos. Rejeitado: o hero dividido com um telemóvel, a fila de cartões de funcionalidades e a pilha de cartões de refeição com um stepper em cada alimento.

**Key Characteristics:**
- O dia como roda: uma fatia por refeição, a meta como aro, o progresso como anel.
- Número de proteína grande em Bricolage Grotesque, tabular, com o "g" a 55 % e em tom apagado.
- Fundo creme, verdes e amarelos do anel; o amarelo só como fundo.
- Listas com filetes, pílulas, uma só borda fina; painéis só onde a informação flutua ou se edita.
- Zero culpa visual: nunca vermelho ligado à nutrição.

## Colors

Uma paleta quente e terrosa tirada do logótipo: creme, verde-folha, amarelo-gema, e uma escala de fatias que vai do amarelo ao verde-escuro. Os valores do frontmatter são os do modo claro; o modo escuro (segue o sistema, com as classes `.dark`/`.light` a forçar) está no sidecar.

### Primary
- **Verde do Anel** (primary): ações principais, a metade ativa do alternador Explorar, o total atingido ("Meta atingida"), os "+N g" das sugestões, o foco do teclado, `caret-color` e `accent-color`. No escuro passa a um verde claro e o texto por cima passa a creme-escuro (on-primary).
- **Verde Broto** (primary-soft): fundo dos botões suaves, hover das linhas, do secundário e das pílulas; a linha da refeição aberta (modo claro); o aviso "Para fechar a meta" (a 50 %, com borda `primary` a 40 % e filetes a 20 %); o chip de grupo selecionado.

### Secondary
- **Amarelo Gema** (accent): só fundo. A etiqueta pré/pós-treino, a pista dos anéis quando a meta chega, a faixa do aro da roda, a seleção de texto. O texto por cima é sempre a tinta fixa (ink-on-accent), nos dois modos.

### Tertiary: as Fatias
- **Fatias de refeição** (meal-pequeno-almoco, meal-meio-da-manha, meal-almoco, meal-lanche, meal-jantar, meal-ceia): uma cor por refeição, derivada do verde e do amarelo do anel. Pintam os setores da Roda, os arcos do anel do dia, o anel de cada linha da agenda e do painel, as fatias do prato 3D e os `MealGlyph`.
- **Fatias de grupo** (`--group-protein/carb/fruit/vegetable/nuts`): as mesmas cores por outra ordem, para as secções do catálogo e os `SectionGlyph`.

### Neutral
- **Creme do Logótipo** (bg): o fundo de tudo, incluindo a barra fixa do dia no telemóvel; também os raios do `SectorGlyph` e o fundo redondo das ilustrações nas listas.
- **Prato** (surface): o painel da refeição aberta e a folha inferior, botão secundário, chips por selecionar, o alternador Explorar, a pílula "Ver o prato", o cubo da roda. No escuro é também o fundo da linha aberta.
- **Tinta Quente** (text): texto e o filete grosso de 2 px por cima da agenda (desde lg), das receitas e das secções de formulário.
- **Tinta Apagada** (text-muted): porções, resumos de alimentos, unidades "g", "de X g", legendas, navegação inativa.
- **Massa** (track): a pista dos anéis por encher, a fatia apagada dos glyphs, a pega da folha inferior, a scrollbar.
- **Filete** (border): a borda fina única de listas, chips, campos e painéis; o filete por baixo da barra fixa do dia.
- **Erro Técnico** (danger): só erros técnicos (rede, formulário inválido), nunca nutrição.

### Named Rules
**The Só Fundo Rule.** O amarelo (accent) e todas as fatias (`--meal-*`, `--group-*`) são só fundo ou traço de anel: nunca cor de texto, nunca texto em cima de uma fatia. Texto sobre o amarelo usa a tinta fixa.

**The Zero Culpa Rule.** Nada ligado à nutrição fica vermelho. Abaixo da meta é "Faltam X g" em tinta normal; ao chegar, a mensagem passa a verde e a pista do anel a amarelo. `danger` existe só para erros técnicos.

**The Uma Fatia, Uma Refeição Rule.** A cor de uma refeição é a mesma na roda, no anel do dia, no anel da sua linha, no prato 3D e no glyph. Não se inventa cor nova para uma refeição ou grupo.

## Typography

**Display Font:** Bricolage Grotesque (com ui-sans-serif, system-ui)
**Body Font:** Figtree (com ui-sans-serif, system-ui)

**Character:** Bricolage dá peso e um toque irregular, de mesa de cozinha, aos títulos e números; Figtree é limpa e redonda para ler porções e textos curtos. `h1`–`h3` levam tracking −0,02em e `text-wrap: balance`; parágrafos `pretty`.

### Hierarchy
- **Display** (800, `--text-display` até 6rem, 0,92): o título da página inicial ("Proteína sem dieta.", máx. 11ch) e o total do dia exemplo. Em telemóvel o título fica a 3,25rem.
- **Headline** (800, 2rem a 2,75rem a partir de lg): títulos de secção na página inicial e nas páginas públicas; a faixa de fecho chega a 3,5rem.
- **Title** (700, 1,0625–2rem): o nome da refeição numa linha da agenda (1,0625rem, 1,125rem desde sm), o título do painel da refeição (2rem), "Para fechar a meta" (1,25rem), passos, receitas. Títulos de página da app ("O meu dia") em 800, 2rem.
- **Number** (`ProteinNumber`, Bricolage 700, tabular): sm 1rem, md 1,25rem (linhas da agenda, alimentos do painel, sugestões), lg 1,5rem (barra do dia no telemóvel), xl 2,75rem (painel da refeição), hero 3,5rem; dentro do anel grande do dia 3,25rem a 800; no cubo da roda cresce em clamp até 5,25rem. O "g" a 0,55em, 600, em text-muted; ao lado, "de X g" em label muted tabular.
- **Body** (400, 1rem/1,5): texto corrido, máx. `max-w-prose`. **Body-lead** (1,125–1,25rem, text-muted): o lead do hero e as legendas de secção.
- **Label** (600, 0,875rem): botões pequenos, chips, porções, navegação, a pílula "Ver o prato". Sem maiúsculas nem tracking largo.

Escala base: 12 / 14 / 16 / 20 / 24 / 32 / 56 px, mais o display fluido.

### Named Rules
**The Número É a Assinatura Rule.** A proteína aparece sempre pelo `ProteinNumber`: Bricolage, bold, tabular, unidade mais pequena e apagada. A única variação é a sugestão para juntar ("+12 g"), em que número e unidade vão em `primary` porque é uma ação. Números em inputs também tabulares.

**The Sem Eyebrows Rule.** Nenhum título leva um rótulo pequeno em maiúsculas por cima. A refeição de uma receita identifica-se com a sua fatia e o nome por baixo do título.

## Layout

A app ocupa o ecrã até 80rem (90rem a partir de 1536 px), com margens de 16 / 24 / 32 px; cabeçalho, conteúdo e rodapé partilham o mesmo contentor. Cabeçalho fixo de 64 px em `bg` com um filete por baixo.

- **Navegação:** três separadores, Hoje, Explorar, Perfil. Barra inferior abaixo de 768 px; barra superior a partir daí.
- **Hoje, a mesa de trabalho:** a partir de 1280 px, três colunas: a agenda (fluida), o painel da refeição aberta (26rem; 28rem desde 1536 px) e uma coluna fixa (18rem; 20rem desde 1536 px) com o anel grande do dia e o prato 3D por baixo. Painel e coluna ficam presos a 96 px do topo; o painel rola por dentro até à altura do ecrã. Entre 1024 e 1279 px há duas colunas (agenda e coluna fixa) e a refeição abre numa folha inferior. Abaixo de 1024 px, uma coluna com uma barra fixa logo abaixo do cabeçalho (anel compacto, número, mensagem e "Ver o prato", filete por baixo) e a refeição numa folha inferior.
- **Agenda:** linhas de 76 px (68 px abaixo de 640 px), 4 px entre linhas; o filete de 2 px por cima só desde 1024 px (no telemóvel separa o filete da barra fixa). "Para fechar a meta" vem logo por baixo.
- **Explorar:** o alternador Alimentos | Receitas no topo, com 20 px por baixo. Catálogo e receitas guardadas até 4 colunas. **Detalhe:** "Adicionar ao meu dia" ao lado.
- **Página inicial (lg+):** duas colunas, texto à esquerda e a roda fixa à direita a 118 % da coluna, a sangrar pela borda do ecrã. Cada refeição da história ocupa ~72svh. Secções separadas por 96 px (128 px em lg).
- **Formulário de boas-vindas e textos legais:** uma coluna centrada.
- Ritmo das listas: linhas de 12 px de padding vertical; 44 px de alvo mínimo em tudo. Sem scroll horizontal de 320 a 2560 px; abaixo de 380 px as pílulas secundárias ficam só com o ícone.

## Elevation & Depth

Plano por defeito: a profundidade vem do creme por baixo do `surface` branco e do filete, não de sombras. As poucas sombras são difusas, quentes (castanho `#1f1b16` a 45–55 %) e com espalhamento negativo, para assentar objetos e não para separar caixas. A única profundidade real é a da Roda: inclinada em CSS 3D (perspetiva 1400 px) com uma sombra de chão, e o prato 3D por cima dela. A folha inferior sobe sobre um véu preto a 40 %, sem sombra própria.

### Shadow Vocabulary
- **Pousado** (`box-shadow: 0 8px 18px -10px rgb(31 27 22 / 0.55)`, hover `0 12px 22px -10px`): o botão primário, que sobe 1 px no hover.
- **Cubo** (`box-shadow: 0 18px 36px -16px rgb(31 27 22 / 0.5)`; no prato do telemóvel `0 12px 26px -14px`): o cubo elíptico com o número no centro da roda e do prato.
- **Sombra da Roda** (`filter: drop-shadow(0 26px 28px rgb(31 27 22 / 0.16))`; escuro `0 26px 30px rgb(0 0 0 / 0.55)`): a roda inclinada; a camada só de legendas não leva sombra.
- **Cartão pousado** (`box-shadow: 0 24px 44px -26px rgb(31 27 22 / 0.45)`): os dois cartões que flutuam sobre a página, o de "Entrar" e o prato aberto por "Ver o prato" no telemóvel.

### Named Rules
**The Sombra Assenta Rule.** Uma sombra só existe para pousar um objeto (botão, cubo, roda, cartão que flutua sobre a página). Listas, linhas, painéis, avisos e chips são planos, com filete.

## Shapes

Círculos e pílulas, porque tudo vem de uma roda. Botões, chips, campos de pesquisa, steppers, badges, o alternador e o disco "+" das sugestões são pílulas ou círculos (9999px); o progresso é um anel. Os contentores que restam têm cantos generosos: linhas da agenda, avisos e blocos recolhíveis a `card`; o painel da refeição, a folha inferior (só os cantos de cima) e o cartão do prato a `panel`; o cartão de entrada a 2rem; a faixa verde de fecho a `band`; campos de seleção e notas a `field`. Ilustrações de alimentos dentro de discos `bg`. O foco é um contorno de 3 px `primary` com 2 px de afastamento e cantos de 0,5rem.

O setor (a fatia) é a forma assinatura: raios grossos da cor do fundo entre setores (5 px na roda grande, 1,6 px no glyph), aro de 9 px com ponta redonda, cubo vazio no centro. Nos anéis de progresso os arcos das refeições separam-se por um pequeno intervalo (2,5 de 100 unidades), como os raios.

## Components

### Buttons
Pílulas firmes, verde cheio para o próximo passo.
- **Shape:** pílula (`rounded.pill`), alvo mínimo 44 px (lg 52 px), ícone de 20 px.
- **Primary:** `primary` com `on-primary`, sombra Pousado; hover sobe 1 px e clareia (brightness 110 %); active encolhe a 98 %. É sempre "Começar agora" com seta à direita nas páginas públicas.
- **Secondary:** `surface` com filete; hover borda verde a 40 % e fundo `primary-soft`.
- **Soft:** `primary-soft` ("Adicionar alimento"). **Ghost:** só texto, hover `primary-soft` ("Cozinhar isto", "Mudar preferências"). **Link:** verde sublinhado com offset.
- **Na faixa de fecho:** botão invertido, `bg` com `text`.

### Chips
- **Style:** pílula de 44 px, `surface`, filete `border`, label 600.
- **State:** selecionado passa a `primary` cheio com `on-primary`; hover da borda a verde 60 %. Os grupos do catálogo são pílulas com a ilustração num disco `bg` e o `SectionGlyph`.
- **Badge amarela:** `accent` com a tinta fixa, 0,75rem 700 e um ícone de raio de 14 px, para "Pré-treino" e "Pós-treino" ao lado do nome da refeição.

### Cards / Containers
- **Regra:** listas com filetes em vez de caixas. Linhas de alimento com filete fino entre elas, ilustração num disco `bg` (32–48 px), nome 600, porção em muted e o `ProteinNumber` à direita.
- **Receitas e secções de formulário:** filete grosso de 2 px em `text` por cima, que passa a `primary` no hover quando a peça é um link.
- **Painéis (só onde a informação flutua ou se edita):** o painel da refeição aberta e "Para fechar a meta". Planos, com filete, sem sombra.

### Inputs / Fields
- **Pesquisa:** pílula de 52 px em `surface` com filete, ícone à esquerda e botão de limpar próprio (o do browser está escondido); foco passa a borda a `primary` e mostra o contorno global.
- **Seleção:** caixa `field` de 48 px em `bg` com filete. Números sempre tabulares.
- **Stepper de porção:** pílula com filete, "−", o número (meias porções "1,5") e "+".
- **Interruptor "Calorias":** switch dentro de uma pílula de 44 px com hover `primary-soft`.

### Navigation
- **Três separadores:** Hoje, Explorar (fica aceso em `/alimentos` e `/receitas`), Perfil.
- **Desktop:** links pílula de 44 px em Figtree 600, `text-muted` e `text` quando ativos. Os três separadores são as três fatias de uma roda: o ativo mostra o seu `SectorGlyph` aceso (16 px); no hover aparece.
- **Telemóvel:** barra inferior fixa (56 px por alvo, `surface` a 95 % com blur, filete por cima, safe-area) com ícones Lucide; o ativo fica com o ícone em `primary` e traço mais grosso (2,4 contra 1,8).
- **Alternador Explorar:** uma pílula `surface` com filete e 4 px por dentro, duas metades de 44 px (Alimentos | Receitas); a atual em `primary` cheio, a outra em muted com hover `primary-soft`.
- **Cabeçalho:** logótipo do anel (32 px) com "Protein Plate" em Bricolage, seletor de língua em pílula.

### ProgressRing (signature)
O anel do logótipo como medidor: SVG decorativo (`aria-hidden`; o número ao lado é o que se lê) que enche no sentido do relógio a partir do topo até à meta, um arco por refeição na cor da sua fatia com um pequeno intervalo entre arcos, escalados para caber quando se passa da meta. A pista é `track`; ao chegar à meta (no anel do dia) passa a `accent`, só como fundo. Os arcos enchem em 250 ms com `--ease-out`; a pista muda de cor em 300 ms.
- **Linha da agenda:** 44 px, traço 16/100, um só arco.
- **Painel da refeição:** 40 px ao lado do título.
- **Anel do dia, grande:** 208 px, traço 9/100, com o número (3,25rem 800) e "de X g" dentro, a mensagem ("Faltam X g", em `aria-live`) por baixo em 1,25rem 600, que passa a `primary` ao chegar. Fixo na coluna da direita, com o prato 3D por baixo.
- **Anel do dia, compacto:** 44 px com o número lg e "de X g" ao lado e a mensagem por baixo, na barra fixa do telemóvel.

### Linha da agenda (MealRow)
Um botão por refeição: anel, nome (com a badge de treino), "X g de Y g" na linha do título e o resumo dos alimentos por baixo, numa linha cortada com reticências. Cantos `card`; hover `primary-soft` a 60 %, 200 ms. Abaixo de 1280 px leva uma seta à direita (escondida abaixo de 360 px) e abre a folha inferior. A partir de 1280 px a linha aberta fica acesa: no claro, fundo `primary-soft`; no escuro, fundo `surface` com uma linha interior de 1 px em `primary` a 45 % (`--row-selected` / `--row-selected-line`).

### Painel da refeição (MealPanel / MealSheet)
O único painel branco da mesa: `surface`, filete, `panel`, 20 px por dentro. Cabeçalho com o anel de 40 px e o título, o `ProteinNumber` xl e "de X g nesta refeição"; a lista de alimentos entre filetes, cada um com ilustração de 32 px, nome, porção, número md e o stepper; por baixo, "Adicionar alimento" (suave) e "Cozinhar isto" (ghost). O mesmo conteúdo abre no telemóvel e no tablet numa folha inferior (vaul): até 88dvh e 42rem de largura, cantos de cima `panel`, pega de 48 × 6 px em `track`, fechar em pílula de 44 px.

### Para fechar a meta
Um aviso verde, não um cartão: `primary-soft` a 50 %, borda `primary` a 40 %, cantos `card`, 16 px por dentro, título com ícone em `primary`. As sugestões são linhas planas de 64 px separadas por filetes `primary` a 20 % (nada de cartões brancos dentro): um disco de 36 px com filete `primary` a 40 % e "+" verde (no hover enche a `primary` com o "+" em `on-primary`), o nome e o detalhe, e o "+N g" em `primary`.

### Ver o prato
No telemóvel, uma pílula de 44 px (`surface`, filete, label) na barra fixa do dia; abaixo de 380 px só o ícone. Abre por baixo da barra um cartão `panel` com o prato 3D e o cubo com o total, assente com a sombra Cartão pousado.

### SectorGlyph / MealGlyph / SectionGlyph
A fatia pequena (28 px por defeito): `parts` setores iguais, os acesos na cor da refeição ou do grupo, os outros em `track`, raios em `bg`. Marca refeições, grupos, passos (acesos cumulativamente: 1, 2, 3 de 3) e o separador ativo da navegação.

### A Roda
SVG renderizado no servidor e decorativo (`aria-hidden`): setores em cor cheia com até 3 ilustrações de alimentos, legendas curvas no aro em Bricolage 700 (sempre a ler-se da esquerda para a direita), aro da meta que enche em `primary` e ganha a faixa `accent` ao chegar, cubo em HTML por cima. Inclina-se em CSS 3D, gira as fatias 850 ms (os alimentos ficam de pé) e esbate as fatias fora de foco a 26 %. No desktop da página inicial, o prato 3D (Kenney) substitui-a por cruzamento de opacidade e fica só a camada das legendas por cima.

### Motion
Uma curva para tudo: `--ease-out` (`cubic-bezier(0.2, 0.8, 0.2, 1)`). Roda 850–900 ms, esbater 450 ms, aro da roda 900 ms, anéis de progresso 250 ms, estados de botão, linha e pílula 150–200 ms. Na página inicial o scroll (IntersectionObserver) comanda a roda, o cubo e o prato. `prefers-reduced-motion` põe todas as transições a 0,01 ms: tudo aparece no sítio. Nada anda sozinho.

## Do's and Don'ts

### Do:
- **Do** pintar cada refeição com a sua `--meal-*` em todo o lado (roda, anéis, prato 3D, glyph).
- **Do** mostrar progresso como um anel que enche a partir do topo, com um arco por refeição e a pista a passar a `accent` na meta.
- **Do** mostrar proteína só pelo `ProteinNumber`, tabular, com o "g" a 0,55em em muted.
- **Do** usar listas com filetes (1 px `border`; 2 px `text` por cima de agendas, receitas e secções) em vez de caixas quando a informação é uma sequência.
- **Do** manter um só painel `surface` por ecrã de trabalho; o resto fica no creme.
- **Do** fazer tudo o que se carrega em pílula com pelo menos 44 px.
- **Do** marcar refeições, grupos, passos e o separador ativo com o `SectorGlyph`.
- **Do** usar o amarelo só como fundo (badge de treino, pista do anel na meta, faixa do aro), com a tinta fixa por cima.
- **Do** mover só com rotação, varrimento e contagem, na curva `--ease-out`, parando tudo com `prefers-reduced-motion`.
- **Do** manter a roda, os anéis e o 3D decorativos: o HTML ao lado diz sempre o mesmo.

### Don't:
- **Don't** usar vermelho, `danger` ou "falhaste" ligados à nutrição; abaixo da meta é "Faltam X g".
- **Don't** pôr texto sobre uma fatia nem usar `accent` ou `--meal-*` como cor de texto.
- **Don't** pôr eyebrows ou rótulos em maiúsculas com tracking largo por cima de títulos.
- **Don't** pôr sombras em listas, linhas, painéis, avisos ou chips; a sombra só pousa botão, cubo, roda e os cartões que flutuam sobre a página.
- **Don't** pôr cartões brancos dentro de um aviso ou de um painel; dentro, linhas com filetes.
- **Don't** empilhar as refeições em cartões com um stepper em cada alimento; a agenda mostra o resumo e o painel edita.
- **Don't** fazer o hero dividido com um telemóvel nem a fila de cartões de funcionalidades.
- **Don't** inventar cores fora da paleta do anel nem fontes além de Bricolage Grotesque e Figtree.
