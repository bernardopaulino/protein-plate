# Especificação

Fonte de verdade para a implementação do Protein Plate ("Protein without the diet"). O plano completo, com diagramas e fontes, está no documento "Plano do projeto: Protein Plate" (Claude Docs).

## 1. Produto

A app prova que atingir a meta diária de proteína é fácil: escolhes alimentos comuns em porções reais, vês a barra encher até à meta e geras receitas com esses alimentos. Sem dieta, sem contar calorias, sem proibir nada. Quem quiser pode ver as calorias, só como informação.

**Princípios** (cada funcionalidade é avaliada contra eles):

1. **Proteína sem dieta.** A app acrescenta, nunca restringe. Não há alimentos "maus".
2. **Comida de verdade.** Catálogo de alimentos naturais, ingredientes culinários e processados simples. Única exceção ultraprocessada, assinalada: proteína whey.
3. **Porções reais.** Números por porção que a pessoa reconhece; os 100 g ficam no detalhe.
4. **Zero culpa.** Abaixo da meta é "faltam 23 g", nunca vermelho nem "falhaste".
5. **Personalizado desde o início.** Login obrigatório (Google ou Apple) e um formulário de boas-vindas curto; a página inicial e o catálogo continuam abertos. Decidido a 3/11/2026: a conta guarda as preferências que tornam o dia e as receitas da pessoa.
6. **Números fiáveis.** A proteína vem sempre da base de dados curada, nunca da IA.
7. **Simples por defeito.** Sem metas nem limites de calorias, sem macros completos, sem registo diário obrigatório. As calorias aparecem só como informação e só para quem as quiser ver (decidido a 6/11/2026; ver "Calorias" na secção 3).

**Critério de sucesso do MVP:** uma pessoa nova chega, em menos de 2 minutos depois de entrar, a um dia que atinge a meta com os alimentos de que gosta.

**Fora do MVP:** metas, limites ou mínimos de calorias, macros completos, registo diário e histórico, produtos de marca, preços, lista de compras, notificações, app mobile.

**Depois do MVP:** v1.1 — vários "dias tipo", receitas em streaming, histórico do peso. v2 — Open Food Facts, lista de compras, custo por grama de proteína, app Expo sobre o mesmo backend.

## 2. Funcionalidades do MVP

| Funcionalidade | O que inclui | Critério de aceitação |
| --- | --- | --- |
| Entrar | Google ou Apple numa só página (`/entrar`); contas novas aceitam os termos ao continuar | Sem sessão, as páginas da app levam a `/entrar` e voltam depois |
| Formulário de boas-vindas | 3 passos (`/comecar`): meta, refeições (com pré e pós-treino), restrições; os alimentos começam em "Como de tudo" e a cozinha nos valores por defeito | Obrigatório antes do dia e das receitas; menos de 1 minuto; tudo editável em `/conta/preferencias`, uma linha de cada vez (também os alimentos e a cozinha) |
| Catálogo | 147 alimentos com a proteína por porção real, por grupos, e pesquisa (24/12/2026: sem filtros nem ordens, para simplificar) | Encontrar um alimento pelo nome, em português ou inglês; público |
| Detalhe do alimento | Proteína na porção habitual e por 100 g, ideias, fonte TCA | Adicionar ao dia a partir do detalhe |
| Dia exemplo | Gerado com as refeições da pessoa, só com o que pode comer e os alimentos de que gosta primeiro | Para metas de 80 a 250 g, total entre 100% e 110% |
| O meu dia ("Hoje") | Refeições, adicionar/remover, porções em passos de 0,5, barra de progresso | Total = soma exata das porções (testado); nunca mostra alimentos excluídos |
| A tua semana | "Comi isto hoje" (opcional) e os últimos 7 dias com a proteína dos dias marcados | Fotografia do dia guardado, calculada pela app; dias sem marca ficam só vazios, sem cor nem texto |
| Calorias (só informação) | Interruptor "Calorias" no "Hoje" (desligado por defeito, guardado na conta): o total do dia, cada refeição e cada item; no dia de receitas, cada dose e o dia; no detalhe do alimento e na receita, um bloco "Calorias" fechado | Calculadas pela app a partir de `content/foods` (nunca pela IA); sempre com "≈"; sem meta, limite, mínimo, cores nem avisos |
| Fechar a meta | "Faltam X g" e 3 sugestões | Cada sugestão cobre o que falta com 1 ou 2 porções, das que a pessoa pode comer |
| Receitas por IA | Uma refeição da pessoa; alimentos opcionais (0 a 6, a app completa a base com o que a pessoa gosta), tempo, doses; opcional: proteína por dose à escolha (10–70 g, senão a meta da refeição) e eletrodomésticos para esta receita (ou "Sem cozinhar"); treino e dieta vêm do perfil | Ingredientes 100% da base de dados e dentro das restrições; proteína à escolha a menos de 20% do pedido; resposta < 15 s |
| Dia completo | "O dia todo", uma das escolhas de `/receitas`: uma receita por refeição do plano, cada uma com a meta dessa refeição e alimentos diferentes; tempo, doses e eletrodomésticos; "Pôr o dia todo no meu dia" | Todas em paralelo (< 15 s); quota suficiente para o dia todo antes de gerar; uma falha não estraga as outras |
| Página da receita | URL público, Open Graph | Abre sem conta |
| Conta | Preferências, exportar e apagar | Exportar inclui tudo o que a app guarda |
| Livro de receitas | Em `/receitas`, por baixo de "Gerar": separadores Guardadas e Recentes (as últimas 50 geradas); na receita, "Pôr no meu dia" troca os alimentos dessa refeição por uma dose da receita | O "Hoje" mostra "Receita: …" na refeição; a proteína continua calculada pela app |
| Backoffice | Painel, utilizadores, receitas, alimentos e duas ações (ver `docs/backoffice.md`) | Atrás do Cloudflare Access; sem dados de saúde por pessoa |
| Base técnica | PWA, PT e EN (`/en`), páginas legais, motion com `prefers-reduced-motion` | Lighthouse mobile ≥ 90 nas 4 categorias |

## 3. Regras de domínio (`src/domain`)

Funções puras, sem I/O, 100% testadas. A UI e o servidor usam as mesmas funções.

### Meta diária

`meta = arredondar a múltiplos de 5 (peso_kg × intensidade)`

| Intensidade | g/kg | Rótulo |
| --- | --- | --- |
| base | 1,6 | "Para começar" |
| moderada | 1,8 | "Treino regular" |
| alta | 2,0 | "Treino intenso" (por defeito) |
| maxima | 2,2 | "Ganhar massa" |

- Peso aceite: 35 a 250 kg (fora disso, pedir confirmação).
- Meta manual opcional: 40 a 300 g (sem peso).
- O peso guarda-se na conta só com o consentimento explícito de dados de saúde (secção 9); a meta calcula-se no servidor.

### Refeições

Seis tipos, sempre nesta ordem: `pequeno-almoco`, `meio-da-manha`, `almoco`, `lanche`, `jantar`, `ceia`.

No formulário de boas-vindas:

1. "Como é o teu dia?" — as quatro refeições da combinação de 4 vêm marcadas e a pessoa toca nas que faz (pelo menos 2). Decidido a 18/12/2026: deixou de haver a pergunta "Quantas refeições fazes?", que repetia esta. A tabela abaixo continua a servir para a conta demo e para os testes.
2. "Alguma refeição à volta do treino?" — se sim, marca (opcional) uma refeição antes do treino e outra depois. Não cria refeições novas; as duas têm de ser diferentes (se coincidirem, fica a pós-treino).

| N.º | Combinação pré-selecionada |
| --- | --- |
| 2 | almoço, jantar |
| 3 | pequeno-almoço, almoço, jantar |
| 4 | pequeno-almoço, almoço, lanche, jantar |
| 5 | pequeno-almoço, meio da manhã, almoço, lanche, jantar |
| 6 | pequeno-almoço, meio da manhã, almoço, lanche, jantar, ceia |

**Pesos** (`MEAL_WEIGHTS`, 8/11/2026): almoço e jantar = 3 (as refeições de prato); pequeno-almoço = 2; meio da manhã, lanche e ceia = 1. A refeição pós-treino vale pelo menos 2 (um lanche pós-treino fica como o pequeno-almoço; um jantar pós-treino continua a 3). Antes, o pequeno-almoço valia o mesmo que o almoço e o jantar (2); mudou porque é realista que as refeições de prato levem mais proteína e as leves menos.

`meta_refeicao = meta × peso_refeicao / soma_dos_pesos_escolhidos`

Exemplo: 160 g, 4 refeições → sem pós-treino ≈ 36/53/18/53 g; com lanche pós-treino = 32/48/32/48 g.

**Refeições leves** (pequeno-almoço, meio da manhã, lanche, ceia; `isLightMeal`): o que a app propõe é só do que faz sentido nelas (`moments` de cada alimento). O dia exemplo e o "Para fechar a meta" só usam alimentos da própria refeição; a base das receitas usa primeiro os da refeição, depois os dos snacks (meio da manhã, lanche, ceia), depois os do pequeno-almoço e nunca uma proteína só de prato (frango ao pequeno-almoço); as conservas de peixe (sardinhas, atum, cavala, mexilhão e salmão fumado) são só de almoço e jantar (8/11/2026); a biblioteca não serve a uma refeição leve uma receita com uma proteína só de prato; o seletor de alimentos das Receitas só mostra alimentos de refeições leves. O que a pessoa escolheu (ou pôs no seu dia) fica sempre, mesmo que não seja da refeição. Numa refeição pós-treino, sugestões e receitas privilegiam opções rápidas (`ease` 1). A pré-treino não muda o peso: o dia exemplo escolhe hidratos e uma proteína rápida e leve (`ease` ≤ 2, gordura ≤ 10 g/100 g) e o prompt pede uma refeição leve.

### Preferências (`src/domain/preferences.ts`)

- **Dieta:** `omnivore`, `pescatarian` (sem carne), `vegetarian` (sem carne nem peixe), `vegan` (só origem vegetal). A origem vem da categoria (`carne`; `peixe`, `marisco`, `conservas`; `ovos`; `laticinios`, `suplementos`), com exceções na despensa (manteiga = laticínio, mel = animal).
- **Alergias e intolerâncias:** `milk`, `gluten`, `egg`, `fish`, `shellfish` (crustáceos e moluscos), `tree-nuts`, `peanut`, `soy`, `sesame`, `lupin`, `mustard`. Cada alimento tem `allergens` (secção 4).
- **As restrições são absolutas:** um alimento excluído nunca entra no dia, nas sugestões, na despensa das receitas nem na lista do modelo; o servidor volta a filtrar o que chega do cliente.
- **Alimentos de que gosta:** ids do catálogo (sem a despensa), limpos das restrições; pelo menos 3 fontes de proteína (`MIN_LIKED_PROTEINS`). Escolhem-se por grupos (`src/domain/food-groups.ts`): 5 secções (proteína, hidratos, fruta, legumes, frutos secos e sementes) e 25 subgrupos (aves, carne, peixe, conservas, marisco, ovos, leite e iogurtes, queijos, leguminosas, soja e tofu; pão, arroz e massa, aveia e cereais, batata e tubérculos; fruta do dia a dia, frutos vermelhos, de verão e tropical, outras; folhas, brócolos e couves, para salada, para cozinhar; frutos secos, amendoim, sementes e tahini). O subgrupo vem da categoria, com exceções por id; cada alimento fora da despensa tem um (teste).
- **Cozinha:** tempo habitual (10, 20, 30, 45 min; pré-seleciona o tempo das receitas) e equipamento (`stove`, `oven`, `microwave`, `airfryer`, `blender`; pelo menos um).

### Proteína

`proteina_g = gramas × proteina_por_100g / 100`

- Cálculos com valores exatos; arredondar só na apresentação (inteiros a partir de 10 g; uma casa decimal abaixo).
- Total do dia = soma exata (pode diferir 1 g da soma das parcelas arredondadas; documentado em teste).
- Formatação com `Intl.NumberFormat('pt-PT')`.

### Calorias (`src/domain/calories.ts`)

`kcal = gramas × kcal_por_100g / 100`

- Só informação, para a pessoa ter uma noção: **nunca há meta, limite nem mínimo**, nem cores ou avisos ligados às calorias. Desligadas por defeito; o interruptor "Calorias" do "Hoje" guarda a escolha na conta (`profiles.show_kcal`, `setShowKcalAction`). O formulário de boas-vindas não pergunta nem lhes mexe.
- Calculadas pela app a partir de `content/foods`, como a proteína; nas receitas, por dose, com todos os ingredientes (incluindo a despensa: o azeite conta). Valores exatos nos cálculos; na apresentação, "≈" e arredondadas de 5 em 5 abaixo de 100 kcal e de 10 em 10 a partir daí, porque são estimativas.
- O "Hoje" diz "≈ X kcal com estes alimentos": o dia é um plano com os alimentos da app, não um registo de tudo o que a pessoa come (bebidas, o azeite deitado a olho e o que come fora do plano não entram).
- **Proteína por 100 kcal** (`proteinPer100Kcal`): quanto da energia de um alimento vem com proteína. Aparece no detalhe, para quem quer saber das calorias escolher sem a app proibir nada.
- As páginas públicas (detalhe do alimento, estático; receita, com cache pública) não dependem da conta: mostram as calorias num `<details>` fechado. A preferência vale no "Hoje" e no dia de receitas.
- Um teste garante que, nas fontes de proteína, as kcal batem com os macros (4/4/9) a menos de 15%.

> Porquê sem limite nem mínimo: um limite precisa de um estado "passaste", que é a culpa do princípio 4; o dia não é um registo completo, por isso um limite comparado com um total incompleto enganava; e um alvo de calorias com sentido exige sexo, idade, altura e atividade (mais dados de saúde) e é aconselhamento nutricional. Se voltar a ser pedido, a versão mais suave é um valor de referência neutro, sem alertas, depois de ver quantas pessoas ligam as calorias (cartão "Calorias" no backoffice).

### Peso de referência

Cada alimento tem `weightBasis`: `raw` (cru, para o que se cozinha), `cooked` ou `as_sold`. Usa-se a forma em que as pessoas medem (80 g de arroz cru, 1 lata de atum escorrido). As receitas usam a mesma base.

### Quantidades realistas (`src/domain/serving-limits.ts`)

Decidido a 24/12/2026: antes o limite era 3 porções habituais de cada alimento (450 g de frango por dose). Por refeição e por pessoa:

- **Carne, peixe, marisco e conservas de peixe: no máximo 200 g, somados** (e 2 porções habituais de cada um).
- **Leguminosas (também edamame e soja em grão): no máximo 300 g, somadas** (e 2 porções habituais de cada uma). Tofu e tempeh não contam.
- Outras fontes de proteína: 2 porções habituais (ovos: 3). Acompanhamentos (hidratos, legumes, fruta, frutos secos): 2. Despensa: 3.

O limite das leguminosas e o dos acompanhamentos (antes 3 porções) vêm da avaliação de 24/12/2026: com metas altas, a IA dava 240 g de arroz cru ou 680 g de feijão a uma pessoa.

Valem no dia exemplo, no "Para fechar a meta", na base, no ajuste e na validação das receitas, também nas da biblioteca. Uma meta alta chega-se com complementos (leguminosas, ovos, queijo, tofu); quando nem assim, a receita fica abaixo e diz o que juntar. O que a pessoa põe no seu dia à mão não tem este limite. No dia exemplo, as leguminosas só passam dos 300 g quando não há mais nada que a pessoa possa comer (vegana sem soja): o dia tem de chegar à meta.

### Dia exemplo (determinístico)

0. Só entram os alimentos que a pessoa pode comer; entre eles, os de que gosta vêm primeiro (os outros só quando faltam opções para uma refeição).
1. Calcula a meta de cada refeição escolhida.
2. Em cada refeição, escolhe a fonte de proteína mais fácil para esse momento (maior `exampleRank`, compatível com `moments`) e um acompanhamento (`carb` ou `vegetable`).
3. Ajusta a fonte de proteína em passos de meia porção (1; 1,5; 2) até ao alvo da refeição, dentro das "Quantidades realistas". A fonte principal dá, se houver, pelo menos 24 g ou 85% do alvo (2 ovos não fazem um jantar); o resto vem de complementos, um só tipo de carne ou peixe por refeição.
4. Total abaixo da meta → acrescenta proteína primeiro na refeição a que mais falta para o seu alvo, preferindo o que a aproxima dele; acima de 110% → reduz primeiro na refeição que mais passa do seu (8/11/2026: antes o almoço podia ficar com o dobro e o jantar com um terço, com o total certo).
5. "Outras opções" troca as fontes com uma `seed`, mantendo o determinismo.

Teste property-based: para todas as metas de 80 a 250 g (passos de 5) e todas as combinações de refeições, total entre 100% e 110%; o almoço e o jantar das combinações pré-selecionadas ficam entre 70% e 160% do seu alvo; e, por amostra, o mesmo com dietas, alergias, alimentos escolhidos e refeições de treino aleatórios.

### Fechar a meta

1. `falta = meta − total`; se ≤ 0, mostra meta atingida e não sugere nada.
2. Para cada alimento `role = protein`, calcula as porções que cobrem a falta (máximo 2).
3. Ordena pela diferença ao alvo, penalizando `ease` alto.
4. Devolve 3, de categorias diferentes.

## 4. Alimentos (`content/foods/*.json`)

O JSON é a fonte única: gera o seed da D1 e um módulo TypeScript tipado para as páginas estáticas. Um teste garante que coincidem.

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | slug | estável; URLs e chaves estrangeiras (ex.: `atum-lata-natural`) |
| `name` | `{ pt, en }` | |
| `category` | enum | carne, peixe, marisco, conservas, ovos, laticinios, suplementos, soja, leguminosas, cereais, tuberculos, frutos-secos, sementes, fruta, legumes, despensa |
| `role` | enum | `protein`, `carb` (inclui fruta), `fat`, `vegetable`, `pantry` |
| `proteinPer100g` | número | da TCA |
| `kcalPer100g` | número | só informação (secção 3, "Calorias") |
| `carbsPer100g`, `fatPer100g` | número | guardados; não aparecem no MVP (servem para validar as kcal) |
| `weightBasis` | enum | `raw`, `cooked`, `as_sold` |
| `processing` | enum | `natural`, `culinary`, `processed`, `ultra` (só ids em `PROCESSING_EXCEPTIONS`, ex.: whey) |
| `portions` | lista | `{ id, label: { pt, en }, grams, default? }`; exatamente uma `default` |
| `moments` | lista | tipos de refeição onde faz sentido |
| `ease` | 1 a 3 | 1 = sem preparação, 2 = rápido, 3 = cozinhar |
| `exampleRank` | inteiro | prioridade no dia exemplo |
| `allergens` | lista | alergénios (secção 3, "Preferências"); `[]` se não tiver |
| `tcaCode` | texto | rastreabilidade: código do item na TCA, `REF` (valores de referência revistos, sem código confirmado) ou `TODO` (por rever; recusado em produção) |
| `ideas` | `{ pt, en }` | ideias rápidas |

**Sem ilustrações** (decidido a 18/12/2026, no redesign "calmo e centrado nos dados"): as listas de alimentos mostram nome, porção e número; refeições, dietas, alergénios, equipamento e grupos usam um só conjunto de ícones de linha (Lucide, `src/components/ui-icon.tsx`). Os modelos 3D (Kenney, `public/models`) ficam só para o prato da página inicial.

**Um prato por refeição e por receita** (25/12/2026, a única exceção): um círculo claro de 52 px com a peça do alimento que dá mais proteína, para reconhecer a linha antes de a ler. São imagens paradas das peças da página inicial (`scripts/assets/render-food-images.ts` → `public/food-images`, 48 imagens, cerca de 3 KB cada), sem three.js. Em 32 alimentos a peça do pacote mostra outra coisa (o camarão é um mexilhão, a batata uma cebola): esses não têm imagem e o prato mostra o alimento seguinte da refeição, ou fica vazio. Catálogo, ingredientes e linhas de alimentos continuam só com texto, porque vários partilham a mesma peça.

**`content:check`** valida: campos obrigatórios, ids únicos, alergénios conhecidos e sem repetidos, proteína 0–90 g/100 g, porções 5–500 g (1–500 g na despensa: uma pitada de sal tem 1 g), uma porção `default`, `ultra` só para exceções.

**Curadoria:** partir de `docs/alimentos.csv`; copiar valores da TCA com o código; definir porções reais; incrementar `FOOD_DATA_VERSION` a cada alteração. Começar pelos 40 alimentos mais usados para desbloquear a UI.

**Fonte:** TCA do INSA (PortFIR). Confirmar termos de reutilização com o INSA antes de publicar; mostrar "Fonte: TCA, INSA". Alternativa: USDA FoodData Central.

## 5. Modelo de dados (D1)

Datas em `integer` (epoch ms), booleanos em `integer`, JSON em `text` validado com Zod; `snake_case` na base, `camelCase` no TypeScript.

| Tabela | Colunas principais | Regras |
| --- | --- | --- |
| `foods` | `id`, `name_pt`, `name_en`, `category`, `role`, `protein_per_100g`, `kcal_per_100g`, `carbs_per_100g`, `fat_per_100g`, `weight_basis`, `processing`, `ease`, `example_rank`, `tca_code`, `ideas_pt`, `ideas_en`, `data_version` | PK `id`; índice `(role, category)`; só o seed escreve |
| `food_portions` | `id`, `food_id`, `label_pt`, `label_en`, `grams`, `is_default` | FK `foods`; índice parcial único: uma `default` por alimento |
| `food_moments` | `food_id`, `moment` | PK `(food_id, moment)` |
| `user`, `session`, `account`, `verification` | Better Auth | sessões sem IP nem user agent |
| `profiles` | `user_id`, `daily_target_g`, `intensity`, `weight_kg`, `manual_target`, `meals` (JSON), `pre_workout_meal`, `post_workout_meal`, `diet`, `allergies` (JSON), `liked_foods` (JSON), `equipment` (JSON), `cook_minutes`, `show_kcal`, `locale`, `consent_version`, `consented_at`, `health_consent_at`, `onboarded_at`, `last_import_id` (obsoleto), `updated_at` | PK `user_id`, FK cascade; preferências na migração 0002; `show_kcal` (desligado por defeito) na 0007; `weight_kg` e `allergies` só com `health_consent_at` |
| `day_plans` | `id`, `user_id`, `name`, `position`, `updated_at`, `revision` | FK cascade; único `(user_id, name)`; v1 usa um plano; `revision` avança exatamente 1 por escrita (trigger `day_plans_revision_guard`, migração 0008) |
| `plan_items` | `id`, `plan_id`, `meal`, `food_id`, `portion_id`, `portion_count`, `position` | FK cascade para `day_plans`; `portion_count` 0,5–4 em passos de 0,5 (CHECK); ids gerados no servidor; sem FK para `foods` (o seed reescreve o catálogo e um alimento retirado não pode apagar dias) |
| `recipes` | `id` (curto), `cache_key`, `locale`, `title`, `summary`, `meal`, `post_workout`, `pre_workout` (null antes da 0006: fora da biblioteca), `source_recipe_id` (cópia reajustada de uma receita da biblioteca, migração 0006; null = gerada pelo modelo ou pré-gerada), `servings`, `variant` (1–3, migração 0001), `prep_minutes`, `steps` (JSON), `protein_per_serving_g`, `meal_target_g` (o alvo da receita: a meta da refeição ou a proteína escolhida), `custom_target` (a proteína foi escolhida pela pessoa, migração 0005), `equipment` (JSON, vazio = sem cozinhar; null antes da 0005), `model`, `prompt_version`, `food_data_version`, `input_tokens`, `output_tokens`, `created_at` | `cache_key` único; imutável; sem dono; índice `(locale, meal, food_data_version)` para a biblioteca |
| `recipe_ingredients` | `recipe_id`, `position`, `food_id`, `grams` | PK `(recipe_id, position)` |
| `saved_recipes` | `user_id`, `recipe_id`, `saved_at`, `favorite` | PK composta; FK cascade; `favorite` (migração 0003) deixou de se usar a 24/12/2026: só há "Guardar"; a coluna fica, para a versão anterior e para a exportação |
| `user_recipes` | `user_id`, `recipe_id`, `created_at` | Histórico ("Recentes"): gravado em cada receita gerada ou servida da cache; só as últimas 50 por pessoa; FK cascade |
| `meal_recipes` | `user_id`, `meal`, `recipe_id`, `used_at` | A receita posta numa refeição do dia (PK `user_id, meal`); desaparece quando a refeição fica vazia; FK cascade |
| `day_logs` | `user_id`, `date`, `protein_g`, `target_g`, `items_json`, `created_at` | "Comi isto hoje" (migração 0010, ADR 0008): PK `(user_id, date)`, data local da pessoa (AAAA-MM-DD; o servidor só aceita a um dia, no máximo, da sua data UTC); fotografia dos itens e proteína calculada pela app; marcar outra vez substitui; FK cascade; entra na exportação; o backoffice não a lê |
| `recipe_jobs`, `recipe_job_meals` | `id`, `user_id`, `created_at` · `job_id`, `meal`, `position`, `status`, `recipe_id`, `code` | Um "Gerar o meu dia" a correr depois da resposta (ADR 0005): uma linha por refeição (`pending`, `ok`, `failed`); FK cascade; o cron apaga os de mais de um dia |
| `usage_counters` | `key_hash`, `day`, `count` | PK `(key_hash, day)`; chaves sempre HMAC com chave diária (IP do convidado ou id do utilizador) ou `global`; cron apaga após 2 dias |
| `ops_counters` | `day` (AAAA-MM-DD, UTC), `metric`, `count` | PK `(day, metric)`; contadores do funcionamento para o backoffice (migração 0004), só nomes de `OPS_METRICS` (secção 12); upsert que soma; cron apaga após 90 dias |

Apagar um utilizador apaga em cascata perfil, planos, itens, receitas guardadas, histórico de receitas, receitas das refeições, sessões e contas. As receitas geradas ficam (não têm dono).

### O dia (só na conta)

Desde 3/11/2026 o dia **vive só na D1**. O `/o-meu-dia` carrega-o do servidor em cada visita; cada mudança aparece logo no ecrã e grava-se a seguir com `saveDayAction` (só os itens, schema `strict`, debounce de 500 ms; um pedido de cada vez, sempre com o dia mais recente; grava logo ao esconder o separador). O ecrã mostra "A guardar…", "Guardado na tua conta." ou o erro com "Tentar outra vez".

**Concorrência otimista (3/12/2026).** Cada escrita do dia sobe `day_plans.revision` em exatamente 1, e um trigger na D1 aborta o batch inteiro se a escrita vier de uma revisão antiga (nada fica a meio). O `saveDayAction` leva a revisão em que o ecrã se baseia: se o dia mudou noutro separador ou dispositivo, não grava, devolve o dia mais recente e o ecrã passa a mostrá-lo com "O teu dia mudou noutro separador ou dispositivo. Já estás a ver a versão mais recente." (as mudanças por gravar desse ecrã perdem-se, mas nunca em silêncio). As escritas feitas no servidor ("Adicionar ao meu dia", receitas no dia, preferências) leem o dia, aplicam a mudança e, se outra escrita chegar entretanto, repetem sobre o dia mais recente (até 3 vezes), por isso nenhuma se perde. Idas à D1 ao gravar: o perfil e o id do plano leem-se em paralelo e a escrita é um só batch; ler o dia é uma só query (o plano com os itens, num left join). A meta, as refeições e as preferências vêm sempre do perfil. Não há cópia no browser: a chave antiga `protein-plate:guest` (que tinha o peso) é apagada ao abrir o "Hoje" e ao sair da conta. O "Adicionar ao meu dia" do catálogo usa `addToDayContextAction` (refeições da pessoa e se o alimento cabe nas restrições) e `addToDayAction` (soma porções se já lá estiver).

> Porquê: com a cópia local, um separador aberto com uma versão anterior da app apagava a cópia nova (versão desconhecida → inválida) e o "Hoje" mostrava "Ainda não tens uma meta"; o envio para a D1 também tinha deixado de ser aceite. Com login obrigatório, a cópia já não trazia nada.

```json
{
  "version": 2,
  "target": { "grams": 160, "intensity": "alta", "weightKg": 80, "manual": false },
  "meals": ["pequeno-almoco", "almoco", "lanche", "jantar"],
  "preWorkoutMeal": "lanche",
  "postWorkoutMeal": "jantar",
  "plan": {
    "items": [
      { "id": "b1", "meal": "pequeno-almoco", "foodId": "skyr-natural", "portionId": "skyr-natural:iogurte", "count": 1 }
    ],
    "seed": 0,
    "isExample": true
  },
  "updatedAt": 1793577600000,
  "owner": "user-id"
}
```

## 6. Receitas por IA (`POST /api/v1/recipes`)

**Versão da API** (decidido a 18/12/2026, ADR 0007): as rotas de receitas vivem em `/api/v1/…`, o contrato que a app móvel vai usar; mudanças incompatíveis vão para `/api/v2`, com a v1 a funcionar até a app antiga deixar de ter uso. `/api/recipes`, `/api/recipes/day` e `/api/recipes/day/<jobId>` (de antes da versão) são o mesmo handler, para as páginas abertas durante um deploy. O login continua por cookie; o da app (bearer) fica para quando houver app.

**Pedido** (só campos fechados, sem texto livre): `foodIds` (0–6, opcional), `meal` (uma das refeições da pessoa), `maxMinutes` (10, 20, 30, 45), `servings` (1–4), `locale`, `variant` e, opcionais, `targetProteinG` (10–70 g por dose; a v1 aceita até 100 e aponta a 70; sem ele, a meta da refeição) e `equipment` (0–5 eletrodomésticos para esta receita; sem ele, os do perfil; vazio = "Sem cozinhar"). Exige sessão (401 `unauthorized`) e formulário concluído (403 `onboarding_required`). A meta da refeição, o pré/pós-treino e a dieta vêm do perfil, nunca do pedido. "Sem cozinhar" com um alimento escolhido que precisa de lume (`ease` 3) → 400 `needs_cooking`.

**Pipeline:**

1. Validar com Zod; a refeição tem de ser da pessoa (`invalid_request`) e os alimentos têm de caber nas restrições (`restricted_food`). A despensa é filtrada pelas restrições.
2. **Base** (`src/domain/recipe-base.ts`): o que a pessoa escolheu, completado pela app com uma fonte de proteína (leve antes do treino) e, se houver espaço, hidratos e legumes ao almoço e ao jantar ou hidratos (podem ser fruta) nas outras refeições; escolhe primeiro entre os alimentos de que a pessoa gosta e que servem para a refeição (sem nenhum, os de outra refeição leve; só o almoço e o jantar aceitam qualquer um: ver "Refeições leves" na secção 3), e, quando é ela a escolher a proteína, prefere fontes que chegam ao alvo em quantidades realistas (ver "Quantidades realistas" na secção 3) e junta até dois complementos (nunca mais carne ou peixe) enquanto não chegar a 85% do alvo; a whey só entra escolhida para a receita; as proteínas escolhidas pela pessoa ficam como estão (só as quantidades se ajustam). Com "Sem cozinhar", só completa com alimentos `ease` 1; sem fogão nem micro-ondas, não escolhe o que se coze em água (`needsBoiling`: cereais crus e leguminosas que não são de lata). Com alimentos escolhidos, a base é estável (muda com a variante, a cache funciona); sem nada escolhido, cada pedido usa uma seed aleatória e traz outra combinação.
3. Rate limiting (5/min por chave).
4. Cache: `cache_key` = SHA-256 de alimentos ordenados + refeição + pós-treino + pré-treino + alvo de proteína (arredondado a 5 g) + se foi escolhido pela pessoa + despensa permitida + equipamento + tempo + doses + idioma + `PROMPT_VERSION` + modelo + `FOOD_DATA_VERSION` + variante (1–3, "Gerar outra"). Se existir, devolve sem custo.
4a. **Biblioteca** (`src/domain/recipe-library.ts`, `src/server/recipes/library.ts`): sem custo, procura uma receita original (não uma cópia) já gerada que sirva a pessoa — mesma refeição, idioma e contexto de treino; `prep_minutes` ≤ tempo pedido; equipamento contido no da pessoa ("Sem cozinhar" só aceita receitas sem equipamento); **todos** os ingredientes, também a despensa, dentro das restrições; os alimentos escolhidos todos presentes; numa refeição leve, nenhuma proteína só de prato que a pessoa não tenha escolhido; nunca uma que a pessoa já viu (o histórico, pela original). Prefere as que têm mais alimentos de que a pessoa gosta; sorteia entre iguais. Reajusta as gramas às doses e as fontes de proteína ao alvo (`fitProtein`) e só serve se ficar a menos de 20% do alvo, com as regras de uma receita nova. Os passos não têm quantidades, por isso o texto não muda. Grava uma cópia (`source_recipe_id`, 0 tokens, a `cache_key` do pedido) e devolve-a; não conta para a quota. "Gerar outra" traz a próxima receita da biblioteca e só chama o modelo quando não há mais nenhuma.
4b. Quotas: global e por conta, reservadas de forma atómica antes do modelo (um upsert condicional cada, `reserveRecipes`), para que pedidos em paralelo nunca passem o limite. Acima delas, só cache e biblioteca.
5. Modelo (`src/server/recipes/model-call.ts`, partilhado com `eval:recipes`): `generateText` + `Output.object` com um **schema fixo**, igual em todos os pedidos (a API compila uma gramática por schema e guarda-a 24 h; um schema por pedido pagava essa compilação em cada receita):
   - `title` ≤ 60, `summary` ≤ 140, `prepMinutes` ≤ 45
   - `ingredients`: 2–10 × `{ foodId: string, grams }`
   - `steps`: 2–8, ≤ 240 caracteres
6. Ingredientes repetidos: a app junta-os (soma as gramas), sem nova chamada. **Ajuste da proteína** (`src/domain/recipe-fit.ts`): se a proteína por dose ficar a mais de 10% do alvo, a app muda só as quantidades das fontes de proteína (×0,4 a ×2,5, entre 20 g e o limite do alimento por dose, com a carne e o peixe até 200 g e as leguminosas até 300 g, somados, e o que falta a ir para as outras fontes; múltiplos de 5 g e ovos inteiros). Os acompanhamentos e a despensa ficam como a IA os escreveu, cortados ao seu limite sem nova chamada (até ×0,4; mais do que isso já seria outra receita e a validação recusa-a). Validar: só ids da lista enviada (escolhidos + despensa permitida); `prepMinutes` ≤ `maxMinutes`; todas as fontes de proteína escolhidas presentes; gramas por dose dentro das "Quantidades realistas"; proteína por dose (calculada pela app) entre 1 e 120 g; com a proteína escolhida pela pessoa, a menos de 20% do pedido depois do ajuste.
7. Falha → 1 nova tentativa com o erro descrito, só se ainda faltarem ≥ 5 s do prazo total de 14 s (cada tentativa tem como timeout o tempo que falta). Sem receita dentro do prazo → erro amigável; a quota da pessoa é devolvida, até 5 falhas por dia (`FREE_FAILURES_PER_DAY`; a partir daí a falha também conta, para um pedido que falha sempre não gastar o total de todos), e o total global fica gasto (o modelo correu). Com proteína escolhida pela pessoa, alimentos que nunca lá chegariam são recusados antes de gastar quota (`target_unreachable`).
8. Calcular proteína, guardar (`recipes` + `recipe_ingredients`), devolver `id` (a quota já foi reservada no passo 4b; uma falha devolve a da pessoa, até 5 por dia).

**Prompt** versionado em `src/server/ai/prompts/recipe.v7.ts` (`PROMPT_VERSION` 7): alimentos com nome, base de peso, porção habitual, máximo por dose e proteína por 100 g; carne e peixe até 200 g e leguminosas até 300 g por dose; acompanhamentos perto da porção habitual; usar todas as fontes de proteína; não inventar ingredientes; quantidades para a receita completa; português de Portugal; sem alegações de saúde; aproximar a proteína por dose do alvo ("a pessoa quer X g" quando foi escolhida); passos sem gramas nem quantidades (a app pode ajustá-las); pós-treino → receita rápida; pré-treino → leve, com hidratos e pouca gordura; só o equipamento disponível ("a pessoa quer cozinhar com…" quando o escolheu para a receita; "sem cozinhar: só se monta" quando não há nenhum; sem fogão, nada de tachos nem água a ferver e o que se coze entra já cozido); nota da dieta (sem carne, vegetariana, vegana). Nunca leva o nome, o peso nem as alergias (os alimentos com alergénios simplesmente não estão na lista). A UI diz se a receita chega à meta da refeição ou "Dá X de Y g", com um complemento que a pessoa pode comer (`recipeTopUp`), ou "Pediste X g por dose", e com o que se cozinha.

**Modelo:** `AI_MODEL` (por defeito `claude-haiku-5-5`), effort `low` e thinking desligado (`src/server/ai/model.ts`), prazo total de 14 s por receita. Medido a 4/11/2026: p50 ≈ 3 s, p95 ≈ 6–7 s, contra 8 s / 12,5 s com o thinking por defeito. Com o prompt 4 (5/11/2026): 25/25 válidas à primeira, p50 2,6 s, p95 3,4 s. `AI_MODE=mock` usa `MockLanguageModelV3` (local e testes).

**Dia completo** (`POST /api/v1/recipes/day`, `src/server/recipes/generate-day.ts`): pedido `{ maxMinutes, servings, locale, equipment? }`. As bases saem de `src/domain/recipe-day.ts` (uma por refeição, com a meta dessa refeição, sem repetir alimentos entre refeições enquanto houver alternativas). Conta uma vez no rate limiting. Primeiro, por ordem do dia, cache e biblioteca (sem repetir a proteína de outra refeição: nem a das receitas da biblioteca já escolhidas, nem a das bases das outras refeições); a quota só tem de chegar para as que faltam (senão 429 `quota_exceeded` com `remaining`, ou, se já houver receitas sem custo, esse código só nas que faltam); a quota dessas reserva-se de uma vez; até aqui é a parte rápida (`planRecipeDay`, só D1), dentro do pedido, por isso as recusas do pedido inteiro (429, 503) chegam logo. **A IA corre depois da resposta** (decidido a 18/12/2026, ADR 0005): o pedido cria um job (`recipe_jobs` + uma linha por refeição em `recipe_job_meals`, `src/server/recipes/day-jobs.ts`) e responde 202 com `jobId`; com `after()` (o `waitUntil` do Worker), `runPendingMeals` gera as que faltam em paralelo com o pipeline normal (uma falha, mesmo um erro da D1, não perde as outras) e escreve cada refeição na sua linha assim que acaba. `GET /api/v1/recipes/day/<jobId>` (só para quem criou o job; outro id dá 404) diz, por refeição, `pending`, `ok` com o `id` ou `failed` com o código; uma refeição pendente há mais de 60 s conta como falhada (o isolate que a gerava morreu). O cron apaga os jobs com mais de um dia. O ecrã do resultado é `/receitas/dia/ver?job=<id>`: mostra cada receita assim que fica pronta (o browser pergunta o estado a cada 1,5 s e o servidor volta a desenhar a página), sobrevive a recarregar e, no fim, oferece "Pôr o dia todo no meu dia" (`applyRecipeDayAction` → `applyRecipesToDay`, numa só escrita, tudo ou nada).

**Pré-geração da biblioteca** (`scripts/recipes/library-generate.ts`, `npm run library:generate`): pela Batch API (metade do preço), com o mesmo prompt, schema e validação do servidor, sem segunda tentativa. Combinações: pt e en × 6 refeições × 4 dietas × 4 conjuntos de equipamento (nenhum; micro-ondas; fogão e micro-ondas; fogão, forno, micro-ondas e airfryer) × 10 (6 sem treino com 10–45 min, 2 pré-treino, 2 pós-treino), 1 dose, alvo de 40 g ao almoço e ao jantar e 25 g nas outras e no pré-treino; base escolhida pela app como num pedido sem alimentos. 1 920 pedidos, ~$0,40 uma vez. `submit` envia, `fetch` escreve `.library/recipes.sql` (ids estáveis, `INSERT OR IGNORE`: carregar duas vezes não duplica) e `library:load:<ambiente>` carrega-o. Repetir quando `PROMPT_VERSION` ou `FOOD_DATA_VERSION` mudarem (as receitas de outra versão dos dados ficam fora da biblioteca).

**Quotas** (configuráveis; só as receitas novas do modelo contam; o total global conta também as tentativas falhadas, porque é ele que limita o custo diário do modelo): 15 receitas novas/dia por conta (`QUOTA_USER`; chave = HMAC do id da conta com chave diária derivada de `IP_HASH_SECRET` + data); nas contas demo, 6 por visitante (`QUOTA_DEMO`: um dia completo de 4 refeições e mais duas; chave = HMAC do IP, com a mesma chave diária; em IPv6 conta a rede /64), e todas as demos juntas no máximo 25% do total global (`DEMO_GLOBAL_SHARE`), para visitas sem conta não gastarem as receitas de quem tem conta; a chave e o limite saem só de `recipeQuota` (`src/server/services/quota.ts`), que a página do dia completo também usa para mostrar o que falta; global `AI_DAILY_LIMIT` (produção: 400/dia, ≈ $0,16/dia; acima, só cache e biblioteca). Custo medido: ~$0,0004 por receita nova (Haiku 5.5, ~2 170 tokens de entrada e ~384 de saída). Os créditos vêm dos $100/mês de API do plano Max (sem rollover); na Console, o Protein Plate tem um workspace próprio com limite de gastos de $5/mês. O Turnstile e a quota de convidados saíram com o login obrigatório.

**Avaliações:** `eval:recipes` corre 25 combinações fixas (5 com a proteína escolhida, eletrodomésticos escolhidos ou sem cozinhar) com a mesma chamada do servidor e mede validade, ingredientes fora da lista, proteína plausível, latência (p50/p95) e tokens; guarda o texto de cada receita em `eval-results/` para rever à mão. Critério: ≥ 90% válidas e p95 < 15 s. Corre antes de mudar prompt, modelo, effort ou thinking; cada mudança do prompt incrementa `PROMPT_VERSION`.

## 7. Autenticação (login obrigatório)

- Better Auth em `/api/auth/[...all]`; só os endpoints usados ficam acessíveis (allowlist).
- **Login obrigatório** para a app (decidido a 3/11/2026). Públicos: `/`, `/alimentos`, `/alimentos/[id]`, `/receitas/[id]`, `/entrar`, páginas legais. As páginas com login usam `requireSession`/`requireProfile` (`src/server/auth/guard.ts`): sem sessão → `/entrar?next=…` (só caminhos internos); sem formulário concluído → `/comecar`. A sessão fica 5 minutos num cookie cifrado (`cookieCache` do Better Auth, JWE, decidido a 18/12/2026): a maioria dos pedidos não lê a D1 para a sessão; em troca, uma sessão apagada noutro dispositivo vale aqui até 5 minutos (sair e apagar a conta limpam o cookie no próprio browser).
- **Google:** cliente OAuth Web; redirect `/api/auth/callback/google` por ambiente.
- **Apple:** App ID + Services ID novos (Services ID = `clientId`); domínio e return URL `/api/auth/callback/apple` registados; client secret JWT ES256 gerado na configuração com `jose` (180 dias); `trustedOrigins: ['https://appleid.apple.com']`. Não funciona em localhost — testar em staging. O email só vem na primeira autorização.
- **Entrar = criar conta:** uma só página; ao continuar, a pessoa aceita os termos (`CONSENT_VERSION` 2), o que põe o cookie curto que o Better Auth exige para criar a conta (`requestSignUp`; uma conta existente entra normalmente). Sem ligação implícita entre contas com o mesmo email; apagar conta exige login recente com o mesmo provider; Apple revoga tokens.
- **Depois do login:** `/conta/bem-vindo` regista o consentimento (contas novas) e segue para `/comecar` (sem formulário concluído) ou para `next`.
- **Conta demo** (decidido a 18/12/2026, para quem avalia o projeto sem conta Google ou Apple; ADR 0004): com `DEMO=on`, `/entrar` mostra "Ver a app sem conta" (e a página inicial liga para lá). `startDemoAction` (`src/server/actions/demo.ts`) cria **uma conta só para essa visita** (`demo-<aleatório>`, email `@demo.invalid`, `src/domain/demo.ts`), montada pelo mesmo caminho do formulário (`savePreferences`), e uma sessão de 2 h nela com o cookie de sessão do Better Auth (mesmo nome, mesmos atributos, assinado com o mesmo segredo). Sem dados pessoais nem de saúde (meta escrita à mão, 150 g; sem peso nem alergias). Ninguém vê as mudanças de outro visitante. O cron apaga as contas demo com mais de 2 h (`deleteExpiredDemos`; tudo o que fizeram vai em cascata, as receitas geradas ficam, como as de qualquer conta) e a conta partilhada da primeira versão (`demo`). Não se apagam pela app (o `beforeDelete` recusa; a conta não mostra "Apagar conta"). Nas páginas Hoje, Receitas e Conta, uma faixa diz que é a demo e "Criar a minha conta" termina a sessão e vai para `/entrar`. Abrir uma demo passa pelo rate limiting das receitas e por um teto de 20 por IP e por dia (HMAC diário). A quota de receitas é por visitante: 6 receitas novas por IP e por dia (`QUOTA_DEMO`), o que chega para um dia completo. O backoffice não conta nem lista as contas demo (`admin/src/data/real-users.ts`).
- **Testes:** `scripts/dev/session.ts` (`npm run dev:session`) cria uma pessoa e uma sessão na D1 local e devolve o cookie assinado (e2e e desenvolvimento; nunca toca em staging nem em produção).

## 8. Rotas e rendering

| Rota | Rendering |
| --- | --- |
| `/` | Estático (o dia exemplo anima-se no cliente) |
| `/alimentos`, `/alimentos/[id]` | Estático, gerado do JSON no build; pesquisa e grupos no cliente |
| `/entrar` | Dinâmico (com sessão, segue para `next`) |
| `/comecar` | Dinâmico, requer sessão; formulário de boas-vindas (Client Component) |
| `/o-meu-dia` | Dinâmico, requer perfil: o servidor manda o dia e as preferências; as mudanças aparecem logo e gravam-se na conta (`saveDayAction`) |
| `/receitas`, `/receitas/dia/ver` | Dinâmico, requer perfil (fora do sitemap e `noindex`). `/receitas/nova` e `/receitas/dia` redirecionam (308) para `/receitas`, com os mesmos parâmetros |
| `/receitas/[id]` | Dinâmico, sem nada da pessoa; o Worker acrescenta `Cache-Control` público longo ao HTML (não aos pedidos RSC). O estado "guardada" vem depois, por Server Action |
| `/conta`, `/conta/preferencias`, `/conta/bem-vindo` | Dinâmico, requer sessão (e perfil, exceto bem-vindo) |
| `/privacidade`, `/termos` | Estático |

`/conta/criar` redireciona (308) para `/entrar`. Sem ISR (o catálogo muda com deploy): as páginas pré-renderizadas servem-se dos assets estáticos (`static-assets-incremental-cache` do OpenNext). Server Actions para mutações da UI; Route Handlers só onde há contrato público (`/api/v1/recipes`, para a futura app) e `/api/health` (verificação do Worker).

**Erros:** `app/[locale]/error.tsx` apanha os erros inesperados de qualquer página dentro do layout (cabeçalho e navegação continuam lá), com "Tentar outra vez" (`retry`), "Ir para o início" e a referência do erro (`digest`, a mesma dos registos do servidor); `app/global-error.tsx` cobre os erros dos próprios layouts, nos dois idiomas, como o 404 global. Nunca vermelho, nunca a mensagem técnica.

**Idiomas sem middleware:** o proxy do Next 16 corre em Node, que no Workers ainda é experimental. Os pedidos das rotas da app (lista explícita `APP_ROUTES`; o routing do OpenNext não aceita lookaheads) são reescritos para `/pt/...` no `next.config.ts` e `/pt/...` redireciona (308) para o endereço sem prefixo. O inglês está publicado desde 5/11/2026 em `/en/...` (`ENABLED_LOCALES`), com os **mesmos caminhos** (`/en/alimentos/ovo`): traduzir os caminhos obrigava a reescritas por idioma e a mudar todos os links, para um ganho pequeno. Sem deteção automática do idioma (o Google rastreia sem `Accept-Language`); o seletor no cabeçalho (`LanguageSwitch`) leva à mesma página na outra língua. O login volta ao idioma da pessoa (`callbackURL` com `getPathname`). As receitas saem no idioma do pedido (o prompt tem as duas versões) e ficam nesse idioma.

**SEO** (`src/lib/seo.ts`): cada página pública tem título e descrição próprios (namespace `seo`), canonical absoluto, hreflang `pt-PT`/`en`/`x-default` (português) e Open Graph/Twitter no seu idioma, com a imagem `public/og/<idioma>.png` (1200 × 630, `npm run og:images`). JSON-LD: `WebSite`, `WebApplication` e `FAQPage` na página inicial, `BreadcrumbList` em cada alimento. O detalhe do alimento liga a até 6 alimentos do mesmo subgrupo (links internos). `sitemap.xml`: as páginas públicas e os 147 alimentos nos dois idiomas, com as alternativas. `robots.txt` fecha `/api/` e as páginas com login nos dois idiomas. `noindex, follow` no `/entrar` e nas receitas geradas (conteúdo de IA sem curadoria: partilham-se, mas não vão para o índice). Fora da produção (staging, local), o Worker responde `Disallow: /` no robots.txt e põe `X-Robots-Tag: noindex, nofollow` em tudo. Search Console: propriedade de domínio verificada por DNS (TXT na Cloudflare) e o sitemap submetido.

## 9. Segurança e privacidade

- User ID só da sessão; ownership antes de cada escrita; Zod em todas as fronteiras.
- Cookies `HttpOnly`, `Secure`, `SameSite=Lax`; limites de tamanho de pedidos.
- HSTS acrescentado pelo Worker só em HTTPS (o preview em `http://localhost` continua a funcionar).
- Cabeçalhos: CSP que só abre o próprio domínio e os providers de login (sem Turnstile desde o login obrigatório). `script-src` mantém `'unsafe-inline'` para os scripts de hidratação do Next: um nonce obrigava a renderizar por pedido as páginas públicas, que hoje são estáticas; não há nenhum `dangerouslySetInnerHTML` com dados do utilizador. HSTS, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva, `frame-ancestors 'none'`.
- O rate limiting do Better Auth não guarda o IP: a chave na tabela `rate_limit` é um HMAC com a chave diária, como nas quotas (`src/server/auth/rate-limit-storage.ts`). Os assets estáticos recebem `nosniff` e HSTS do `public/_headers`, porque não passam pelo Worker.
- A IA só recebe ids e nomes de alimentos, a refeição, o equipamento e a dieta.
- **Dados de saúde (RGPD, art. 9.º):** o peso e as alergias só se guardam com consentimento explícito (`health_consent_at`), pedido ao lado do campo a que diz respeito: "Guardar o meu peso na conta" por baixo do peso e "Guardar as minhas alergias na conta" quando se escolhe uma alergia (a mesma escolha nos dois sítios). O peso nunca trava o formulário (decidido a 18/12/2026): sem consentimento, o browser calcula a meta e só ela se guarda (como meta escrita à mão; o peso não sai do ecrã). As alergias precisam de ser guardadas para tirar os alimentos, por isso sem o consentimento o último passo não avança (a caixa está logo por baixo). Exportar inclui-os; apagar a conta apaga-os. O backoffice nunca os mostra por pessoa (só contagens agregadas, com "<5" abaixo de 5).
- Os contadores do funcionamento (`ops_counters`) são só nomes de um conjunto fixo e totais por dia: nunca o utilizador, o email, o IP, os alimentos ou o corpo de um pedido.
- Sem analytics de terceiros (opcional: Cloudflare Web Analytics, sem cookies). D1 na UE. Exportar dados (JSON) e apagar conta na app. Idade mínima 16 anos para conta.
- **Avisos:** landing e meta — "Informação geral, não substitui um nutricionista ou médico. Se tens uma doença renal, estás grávida ou tens outra condição de saúde, fala com um profissional antes de aumentar a proteína." Receitas — "Gerada por IA. A proteína é calculada a partir da TCA. Confirma alergénios e intolerâncias."

## 10. Ecrãs

1. **Página inicial** (encurtada a 25/12/2026, de 6 para 4 ecrãs num telemóvel): "Proteína sem dieta." gigante, o lead, "Começar agora" e "Ou vê a app sem conta"; a roda do dia exemplo inteira logo no primeiro ecrã (por baixo no telemóvel, ao lado no desktop). A seguir, o dia exemplo: no telemóvel, uma linha por refeição como no "Hoje" (nome, proteína e os alimentos com a porção por baixo); no desktop, um capítulo por refeição com a roda fixa ao lado (o scroll gira a roda e traz à frente a refeição que se está a ler). No fim, o total com "Meta atingida." e "Ver os alimentos". Depois, os 3 passos, as perguntas frequentes, um fecho no bloco `--hero` com "Começar agora" e, por baixo, o aviso de saúde.
2. **Entrar:** benefícios (cada um enche mais uma fatia) e, por baixo, o cartão com Google e Apple; ao lado (md em diante), uma roda inteira a meio, com as legendas; "Ao continuar, aceitas os Termos e a Política de Privacidade".
3. **Formulário de boas-vindas** (3 passos, em modo de foco: só o logótipo e a língua no cabeçalho, sem navegação nem rodapé; barra de progresso, transições laterais, barra de ações fixa em baixo): meta (peso com o resultado ao vivo e a caixa de consentimento por baixo, intensidade em cartões; meta manual opcional), refeições (quais, treino com pré e pós), restrições (dieta em cartões, alergias com o consentimento) → "Criar o meu plano" → "Tudo pronto!" → Hoje.
4. **Hoje** (redesign de 24/12/2026, que substitui a "Mesa de trabalho"): um só número e a lista das refeições. No topo, um bloco verde-escuro com a proteína do dia, "de X g", uma barra com um troço por refeição e "Faltam X g." ou "O teu plano chega à meta."; "Meta atingida." só aparece (com um visto) depois de "Comi isto hoje", porque até lá é só um plano; no telemóvel vai de borda a borda e ocupa o lugar do cabeçalho do site. Por baixo, uma linha por refeição, pela ordem do dia: o nome (com a etiqueta pré ou pós-treino), os alimentos (ou "Receita: …") e a proteína; "faltam X g" só aparece enquanto o dia não chega à meta. Tocar numa linha abre a refeição no próprio sítio (cada uma abre e fecha por si, para nada saltar debaixo do dedo): os itens com stepper de meia porção, "Adicionar alimento" e "Cozinhar isto" (com 2 alimentos ou mais). "Para fechar a meta" mostra 2 sugestões por baixo das refeições e desaparece quando a meta chega. No dia exemplo, "Outras ideias" troca-o. "A tua semana" são 7 círculos e "Comi isto hoje"; "Atualizar" só aparece se o dia mudou depois de marcado. O botão "Opções do dia" abre uma folha com "Calorias" (ligado: "≈ X kcal com estes alimentos" no bloco, as kcal de cada refeição e de cada item), "Mudar preferências" e "Começar com outro dia exemplo" (pede confirmação se trocar o dia da pessoa). Gravar é silencioso; só se mostra quando falha ou quando o dia mudou noutro sítio. Sem rodapé do site: a língua, a privacidade e os termos ficam no Perfil. No computador (desde 1024 px), duas colunas: o número, as sugestões e a semana à esquerda, as refeições à direita.
5. **Adicionar alimento** (dentro do Hoje): folha inferior com a pesquisa e 12 sugestões para a refeição (os de que a pessoa gosta, as fontes de proteína e os mais fáceis primeiro; sem o que a refeição já tem). Um toque em qualquer ponto da linha junta uma porção; a folha fica aberta para juntar mais. A pesquisa vê todos os alimentos permitidos.
6. **Catálogo** (público, redesign de 25/12/2026): no bloco verde, "Quanta proteína tem?", a pesquisa e os mesmos grupos do formulário (Todos, Proteína, Hidratos, Fruta, Legumes, Frutos secos e sementes); por baixo (ao lado, no computador, com o bloco sempre à vista), os alimentos por subgrupo (ou por grupo, em "Todos"), sempre com mais proteína primeiro. Cada linha é o nome, a porção e a proteína. O grupo escolhido fica ao voltar do detalhe (sessão).
7. **Detalhe** (redesign de 25/12/2026): no bloco verde, voltar ao catálogo, o nome, a proteína da porção habitual num só número e "Adicionar" ao lado da refeição. Os alimentos com mais de uma porção (13 em 147) mostram-nas como escolhas, e o número segue a escolhida. Sem sessão o botão é "Entrar para pôr no meu dia"; sem plano, "Fazer o meu plano"; um alimento fora das restrições diz porquê. A seguir, só o que o número não diz: por 100 g, "Calorias" fechado (por porção, por 100 g e proteína por 100 kcal), ideias, alimentos parecidos e a fonte.
8. **Receitas** (`/receitas`, redesign de 24/12/2026; substitui "Nova receita" e "O dia todo" em ecrãs separados): tudo num ecrã. No bloco verde, "O que queres cozinhar?" com as refeições da pessoa e "O dia todo", uma linha com o que se vai usar ("≈ 40 g de proteína · até 20 min", e "Com …" quando há alimentos escolhidos) e "Gerar receita" ou "Gerar o meu dia". Um toque chega: a app escolhe a base. "Ajustar" abre uma folha com o tempo, as doses, "Alimentos que tens" (o seletor por grupos, até 6), "Proteína por dose" (a meta da refeição ou "Escolho eu", com − / + de 5 g e o número) e "Como queres cozinhar?" (o que a pessoa tem em casa, mais "Sem cozinhar"); para o dia todo, só o que se aplica a todas as receitas. "Cozinhar isto" (no Hoje) e "Gerar outra" chegam com tudo já escolhido, pelo URL. A quota só aparece quando não chega para o dia todo. Por baixo (ao lado, no computador), o livro da pessoa: Guardadas e Recentes, uma linha por receita (título, refeição, tempo e proteína por dose).
9. **Receita** (redesign de 24/12/2026): no bloco verde, voltar às Receitas, partilhar e guardar (ícones), o título, refeição, tempo e doses, a proteína por dose e quanto cobre da meta da refeição (ou "Pediste X g por dose"; quando fica aquém, o que juntar para lá chegar). A seguir, os ingredientes ("Calorias" fechado por baixo, por dose), os passos (com que se cozinha), "Gerar outra" e o aviso de IA. "Pôr no meu dia" fica fixo em baixo no telemóvel, no lugar dos separadores, com a refeição ao lado (uma dose, sem a despensa e só o que a pessoa pode comer, convertida para porções reais em meias porções — `src/domain/recipe-to-day.ts`); no computador está no bloco verde. Quem abre sem conta vê "Entrar para pôr no meu dia" e volta à mesma receita depois de entrar.
10. **O dia todo em receitas** (`/receitas/dia/ver`): no bloco verde, a proteína do dia contra a meta (e as kcal, com "Calorias" ligado) e "Pôr o dia todo no meu dia"; por baixo, uma linha por refeição, que aparece assim que a receita fica pronta; para as que falharam, "Gerar só esta". O "Hoje" diz o que comer; as Receitas dizem como cozinhar e voltam ao dia com "Pôr no meu dia".
11. **Perfil** (`/conta`): a meta diária num só número, no bloco verde, e uma linha por ação: "As minhas preferências", "Todos os alimentos" (o catálogo), a língua, exportar, privacidade, termos, sair e apagar a conta (com confirmação).
    - **As minhas preferências** (`/conta/preferencias`, 25/12/2026; antes, o formulário em 6 passos): uma lista com cinco linhas (meta diária, refeições e treino, alimentação e alergias, alimentos de que gosto, cozinha), cada uma com o que está guardado. Tocar numa abre só essa parte numa folha inferior, com os mesmos campos do formulário de boas-vindas, e "Guardar" muda só essa parte (`src/features/onboarding/preferences.ts`). A linha mostra logo o valor novo e "Guardado"; fechar sem guardar não muda nada.
    - Nos alimentos: "Como de tudo", secções, subgrupos que se escolhem inteiros e abrem para afinar, pesquisa; no mínimo 3 fontes de proteína.
    - O consentimento do peso e o das alergias são pedidos à parte: a caixa só vem marcada se esse dado já estiver na conta, e tirar um não mexe no outro.
    - Ao mudar a alimentação ou as alergias, quem "come de tudo" continua a comer de tudo o que passa a poder. Aos outros saem os alimentos excluídos e, se ficarem menos de 3 fontes de proteína, a app junta as mais fáceis e diz quais antes de guardar.

Navegação (24/12/2026): três separadores — Hoje, Receitas e Perfil — numa barra inferior no telemóvel (escondida no formulário e na receita) e na barra superior no desktop. Só aparecem a quem entrou (25/12/2026): um visitante tem "Entrar" no cabeçalho. As páginas públicas são estáticas e o cookie da sessão é `httpOnly`, por isso o browser guarda só um "1" em `localStorage` (`src/lib/sign-in-hint.ts`) quando abre um ecrã que exige sessão e apaga-o em `/entrar` e ao sair; é uma pista para escolher os links, nunca uma permissão. O "Explorar" desapareceu: os alimentos escolhem-se dentro do Hoje, e o catálogo público abre-se pela página inicial, pelo Perfil, pelo rodapé e pelo Google. O catálogo e o detalhe têm o mesmo bloco verde, mas, por serem públicos, mantêm o cabeçalho (logótipo, "Entrar" e língua) e o rodapé. Os ecrãs da app não têm rodapé e, no telemóvel, também não têm o cabeçalho do site: começam no `ScreenHero`, o bloco verde com o título e o que o ecrã serve para ver ou fazer (`src/components/layout/`). Tom: tu, frases curtas, sempre o próximo passo ("Faltam 23 g. Um skyr resolve.").

## 11. Design

- Direção "Calmo e centrado nos dados" (redesign de 18/12/2026, escolhida pelo Bernardo depois da auditoria; substitui a "Roda dos Alimentos" de 6/11/2026, que se lia como infantil): uma ferramenta em que os números mandam. Base neutra, um só verde, Geist com números tabulares, cantos de 8 px (controlos) e 12 px (contentores), sem sombras nem ilustrações. A roda fica na página inicial e no logótipo; o prato 3D só na página inicial no desktop. Sistema em `DESIGN.md`.
- **Fatias** (tokens só de fundo ou traço): uma cor por refeição, numa escala sóbria do verde e de cinzentos (`--meal-pequeno-almoco` #9FC3AD, `--meal-meio-da-manha` #CFE0D5, `--meal-almoco` #1F6B45, `--meal-lanche` #6F9E82, `--meal-jantar` #123F29, `--meal-ceia` #BDBDB6; escuro em `globals.css`). Nunca texto sobre elas.
- **A Roda** (`src/components/wheel/`): `Wheel` em SVG (renderiza no servidor, aria-hidden), só na página inicial: fatias de cor lisa, o nome de cada refeição curvo no aro (sempre a ler-se da esquerda para a direita), o aro da meta e o cubo em HTML por cima; inclina-se em CSS 3D, gira as fatias e esbate as que não estão em foco. No desktop sangra pela borda do ecrã e dá lugar ao prato 3D (fica só a camada das legendas). `SectorGlyph`/`MealGlyph`/`SectionGlyph`: a fatia pequena que marca refeições, grupos e o separador ativo da navegação no desktop.
- **O número do dia** (`src/components/protein/day-total.tsx`): `DayTotal`, dentro do `ScreenHero` (o bloco `--hero`, verde-escuro nos dois modos), com o `ProteinNumber` a 5,5rem, a barra (`progressbar` "Proteína do dia", um troço por refeição em `--accent`; passada a meta, os troços encolhem para caber) e "Faltam X g." em `aria-live`. O `ScreenHero` é o único bloco de cor de cada ecrã.
- **Hoje** (contrato em `.impeccable/surfaces/`): um número grande, o resto em linhas com filetes, sem caixas nem anéis. A refeição abre no próprio sítio (`MealSection`), igual no telemóvel e no computador; só "Adicionar alimento" e "Opções do dia" abrem folhas inferiores (`BottomSheet`).
- **Contentores:** listas com filetes em vez de caixas (refeições do "Hoje", alimentos do catálogo, ideias e parecidos no detalhe, livro de receitas, ingredientes, Perfil e preferências), com o título da lista pequeno e em muted. A cor fica só no `ScreenHero`, que leva as escolhas do ecrã (`HeroChoices`) e a ação; o que se usa de vez em quando abre numa folha inferior.
- Display: `--text-display` (até 6rem) só no título da página inicial; títulos em 600. Sem eyebrows. Botões, chips e campos com 8 px (`--radius-control`), contentores com 12 px (`--radius-card`); sem sombras (a profundidade é `surface` sobre `bg` e um filete).
- Superfícies do browser: seleção a `--primary-soft`, cursor e `accent-color` em `--primary`, scrollbar `--track`, sublinhados com offset.
- Tokens (claro / escuro): `--bg` #F7F7F5 / #111211 · `--surface` #FFFFFF / #1A1B1A · `--text` #1A1A18 / #EDEDEA · `--text-muted` #5C5C57 / #A3A39D · `--primary` #1F6B45 / #6CC08F · `--accent` #E6DCC3 / #CFC4A6 (só fundo, com a tinta fixa) · `--track` #E8E8E4 / #2A2B29 · `--hero` #14402B / #17382A (o bloco do dia, com `--on-hero`, `--hero-muted` e `--hero-track`) · `--danger` #B3261E / #F2B8B5 (só erros técnicos).
- Tipografia: Geist (títulos, texto e números), com `tabular-nums`; escala 12/14/16/20/24/32/56.
- Componentes próprios: `ProteinNumber`, `DayTotal`, `MealSection`, `PortionStepper`, `FoodCard`, `SuggestionChip`, `RecipeCard` (a refeição com a sua fatia por baixo do título), `FilterChips`, `BottomSheet` (adicionar alimento e opções do dia), `OptionCard`, `DeleteAccountDialog`, `Wheel`, `SectorGlyph`.
- Sem ilustrações além do prato de cada refeição e receita (`Plate`): ícones de linha (Lucide, `UiIcon`) nas refeições, intensidades, dietas, alergénios, equipamento e grupos; as listas de alimentos só com texto e números.
- Movimento: a gramática é a rotação em torno de um centro (a roda gira até à refeição em foco, 850 ms), o varrimento das fatias e do aro, e os números que contam; tudo com a curva `--ease-out`. Na página inicial, uma só linha de tempo: o scroll (um IntersectionObserver) comanda a roda, o cubo e o prato 3D, sem a biblioteca motion. `motion` 14 (`LazyMotion` + `m`) só nas ilhas da app que o usam (formulário de boas-vindas, receitas). `MotionConfig reducedMotion="user"` e o CSS global param tudo com `prefers-reduced-motion` (a roda aparece logo no sítio).
- A11y: contraste ≥ 4,5:1, alvos ≥ 44 px, foco visível, teclado em tudo, `aria-live` para "Faltam X g", `lang="pt-PT"`.

### 3D

O prato do dia em 3D, para a ideia se perceber num segundo (com comida de verdade chegas à meta).

- **Disposição** (`src/domain/plate-layout.ts`, função pura, sem three): o prato é um disco de raio 1; as peças (raio 0,16) ficam dentro do raio útil (0,8), por dentro do anel. Cada refeição do dia tem um setor, pela ordem do dia (as refeições vazias guardam o seu, para o prato não saltar). Com mais de uma refeição, o cubo (raio 0,36) fica livre, porque leva o número por cima. Uma peça por porção até 3 (a meia porção é uma peça a 70 %); com mais de 3 porções, uma peça maior (130 %) e "×N" na legenda HTML. As peças põem-se num girassol de pontos, das mais perto do centro do setor para fora, com sobreposição de no máximo 25 % da soma dos raios; se não couberem, as do setor encolhem 15 % de cada vez (no limite, a peça vai para o sítio mais livre). Rotação pelo hash do id: o mesmo dia dá sempre o mesmo prato e mudar uma refeição não mexe nas outras.
- **Stack:** `three` e `@react-three/fiber` (versões exatas no `package.json`), sem `@react-three/drei` (os poucos helpers são à mão) e sem DRACO, meshopt nem KTX2: precisam de WebAssembly e a CSP não o abre. A quantização (`KHR_mesh_quantization`) e o WebP (`EXT_texture_webp`) leem-se sem descodificador. No Chrome, o `GLTFLoader` lê as texturas com `fetch(blob:)`, que o `connect-src 'self'` bloqueia: um plugin troca-o pelo `TextureLoader` (`<img>`, e o `img-src` já aceita `blob:`), por isso a CSP fica igual.
- **Modelos:** Kenney Food Kit 2.0 (CC0, licença em `public/models/LICENSE-kenney.txt`). A Kenney não deixa descarregar por script: o zip descarrega-se à mão e `scripts/assets/fetch-food-models.ts [zip]` liga cada alimento a um modelo (pelo id e, por omissão, pelo subgrupo de `food-groups.ts`; a despensa usa um genérico), otimiza com `@gltf-transform/cli` (dedup, prune, weld, quantize, a paleta partilhada a 128 px e em WebP), grava `public/models/<nome>.<hash>.glb` e gera `src/content/food-models.generated.ts`. Nunca um buraco no prato: todos os alimentos têm modelo. 56 modelos, 398 KB no total (a maioria entre 3 e 9 KB). O modelo tem de se ler como o alimento: as aves usam a coxa, a massa a tigela de noodles, os iogurtes e o skyr o pacote pequeno de lacticínio e os queijos frescos o montinho branco (o bife cozinhado parecia piza, a caixa de takeaway lia-se como comida de fora e a tigela vazia não se lia como iogurte). Os alimentos que se contam (ovo, banana, tangerina…) têm a unidade em gramas, para o detalhe mostrar "2 tangerinas" como duas peças.
- **Cache:** os assets estáticos servem-se antes do `worker/index.ts`, por isso o `Cache-Control` vem de `public/_headers`: `/_next/static/*` e `/models/*.glb` com `public, max-age=31536000, immutable` (os nomes têm o hash do conteúdo). O resto fica com o do Workers (`max-age=0, must-revalidate` + ETag).
- **Cena** (`src/features/plate-3d/scene/`, só React, three e o domínio): o prato (torno), as fatias da Roda (cada setor da disposição tingido com a cor da sua refeição, `--meal-*`, com raios da cor do prato), o anel e as peças. O anel na borda é o `DayRing` em 3D: enche em `--primary` até à meta, no sentido dos ponteiros do relógio a partir de cima; ao chegar, a faixa de fundo passa de `--track` a `--accent` (só como fundo, como no 2D). Nunca vermelho, nunca "falhaste". Cores do prato e do anel lidas dos tokens no elemento, atualizadas quando o tema do sistema muda; a luz é branca com um toque do `--accent` e o chão reflete o `--bg`. Materiais do anel sem luz: as cores ficam iguais às dos tokens.
- **Movimento:** `frameloop="demand"`: a cena só desenha quando algo muda. Uma peça nova cai no prato em 300 ms com a curva do `--ease-out`; se o setor se rearruma, as peças mudam de lugar com a mesma curva; o anel enche em 250 ms (como o anel do dia). Com `prefers-reduced-motion`, tudo aparece logo no sítio. Nada anda sozinho (sem rotação automática).
- **Ciclo de vida:** um só canvas por página; ao sair, liberta geometrias, materiais e texturas. Sem WebGL 2, com `saveData` ou se o contexto se perder, não aparece 3D nenhum e a página fica como sem ele.
- **Acessibilidade:** o canvas é decorativo (`aria-hidden`): o `DayTotal` em HTML é a fonte de verdade e o que os leitores de ecrã leem. O wrapper diz quantas peças há (`data-pieces`), se os modelos chegaram (`data-ready`) e se alguma se mexe (`data-animating`).
- **Desempenho:** o three só chega pelo `LazyPlate3D` (`next/dynamic` com `ssr: false`); uma regra de ESLint proíbe importá-lo (ou a cena) noutro sítio, porque metê-lo no JavaScript de uma página também o mete nos prefetches dos links para ela. Chunk do 3D (three + fiber + cena): 959 KB, 253 KB gzip, 208 KB brotli. Só entra na página inicial no desktop; nunca em `/entrar`, `/alimentos`, no detalhe, no "O meu dia" nem na página inicial em telemóvel.
- **Onde aparece:**
  1. **Página inicial** (pública), a partir de lg: a roda fixa ao lado da história passa a ser o prato 3D com os alimentos do dia exemplo (fatias tingidas com a cor de cada refeição, raios da cor do prato); gira com a curva da app para trazer à frente a refeição que se está a ler e esbate as outras fatias. Antes do 3D chegar (e sem WebGL, com poupança de dados, em tablet e telemóvel) fica a roda em SVG, com a mesma inclinação; a troca é um cruzamento de opacidade quando os modelos estão desenhados. Carrega depois do LCP, do `load` e com o browser livre (`requestIdleCallback`); em telemóvel não pede nada. O LCP continua a ser o texto do hero e a página continua sem a biblioteca motion.
  O detalhe do alimento e o "O meu dia" deixaram de ter 3D (decidido a 18/12/2026): competiam com os números; o anel do dia diz o mesmo.
- **Responsive** (de 320 px a ecrãs de 2560 px): a app ocupa o ecrã até 80rem (90rem a partir de 1536 px), com margens de 16/24/32 px (utilitário `app-container`, igual no cabeçalho, no conteúdo e no rodapé). Telemóvel: uma coluna e barra de navegação em baixo. Desktop: o "Hoje" tem o número, as sugestões e a semana à esquerda e as refeições à direita (desde 1024 px); as Receitas têm o bloco de gerar à esquerda e o livro à direita; o detalhe de um alimento tem o "Adicionar ao meu dia" ao lado; o catálogo vai até 4 colunas. O formulário de boas-vindas e os textos legais ficam numa coluna centrada (leitura e foco). Os testes e2e verificam que não há scroll horizontal a 320, 768, 1024, 1440 e 2560 px e que o conteúdo usa a largura.

## 12. Qualidade

| Nível | Ferramenta | Cobre |
| --- | --- | --- |
| Domínio | Vitest + fast-check | 100% de `src/domain` (o prato 3D: nada fora do prato, sobreposição limitada, determinismo, setores estáveis) |
| Conteúdo | Vitest | JSON válido, seed = módulo tipado |
| Servidor | Vitest numa D1 local real | ownership com 2 utilizadores, preferências e restrições, quotas por conta, validação de receitas com modelo simulado |
| E2E | Playwright contra `preview`, com a sessão de `scripts/dev/session.ts` | login obrigatório, formulário de boas-vindas, ajustar o dia, gerar receita (mock); prato 3D (`plate-3d.spec.ts`, WebGL do SwiftShader): a 390 px a página inicial não pede o three nem `.glb`, nem `/entrar` e `/alimentos` (com os prefetches); a 1440 px o canvas aparece e enche, e sem JavaScript o hero lê-se; "Ver em 3D" pede o modelo, roda com as setas e ao arrastar, "Repor vista" volta ao início; no "O meu dia" um alimento novo acrescenta uma peça (`data-pieces`) e o "Faltam X g" continua certo; com reduced motion nada se mexe e sem ele a peça cai e para; o bloco recolhível do telemóvel só pede o three ao abrir; nenhum erro na consola |
| Backoffice | Vitest (`admin/test`) | acesso, privacidade dos dados de saúde, CSRF, ações |
| A11y | axe-core + Lighthouse CI | páginas principais, claro e escuro (também com o prato 3D carregado na página inicial, no detalhe e no "O meu dia") |
| IA | `eval:recipes` | antes de mudar prompt/modelo |

**CI:** PR → lint, typecheck, content:check, testes, build OpenNext, e2e. Merge em `main` → o mesmo e depois deploy staging + migrações (~11 min). Produção → workflow manual "Deploy produção" (lançá-lo é a confirmação); recusa um commit sem o CI verde e por isso não repete os testes. **Lighthouse** num workflow à parte (8/11/2026: no CI de cada push corria depois do deploy, não protegia nada e um runner lento punha-o a vermelho): à segunda de manhã contra o staging e à mão contra o staging ou a produção; mediana de 5 corridas, falha abaixo de 90 em qualquer categoria. Fora da produção o Worker serve `noindex`: aí o SEO conta auditoria a auditoria (título, descrição, estado HTTP, links, imagens, hreflang, canonical), sem as de indexação. Localmente, `npm run test:lighthouse` contra o Worker local é só indicativo (o `wrangler dev` não comprime as respostas).

**Performance:** as páginas públicas (landing, `/entrar`, `/alimentos`, detalhe) não carregam a biblioteca de motion; as entradas são CSS (`tw-animate-css`, transições) e o texto principal é visível desde o primeiro paint (é o LCP). A motion fica nas páginas da app (formulário de boas-vindas, receitas). O 3D segue as regras da secção 11 ("3D"): o chunk do three só chega quando deve e nunca no telemóvel na página inicial, por isso o Lighthouse mobile não o vê.

**Observabilidade:** Workers Logs em JSON, uma linha por evento, sempre por `src/server/log.ts` (`level`, `msg` e campos de valores simples; nunca um objeto, para não entrar um corpo ou uma linha da base de dados): id do pedido, rota, estado, duração, código de erro; sem PII. De um erro só fica o nome (`errorName`): a mensagem de um erro da D1 traz os parâmetros da consulta. Por geração: modelo, tokens, latência, resultado da validação.

**Contadores do funcionamento** (`ops_counters`, lidos pelo backoffice; padrão do Rejection Quest): gravam-se depois da resposta (`waitUntil`), num só batch com o que estiver pendente. Os que podem vir em rajadas (4xx do login, ações recusadas) ficam em memória por isolate e gravam-se no máximo uma vez por minuto; os outros (receitas, erros do servidor) gravam-se logo, porque com pouco tráfego um isolate pode morrer sem outro pedido que grave o pendente. Sem `ExecutionContext`, gravam logo. Uma falha a gravá-los nunca afeta o pedido (são indicativos). Os nomes são um contrato fixo (`OPS_METRICS` em `src/domain/ops-metrics.ts`):

- `recipes.ok.new` (receita nova do modelo), `recipes.ok.cached` (da cache), `recipes.ok.library` (da biblioteca, reajustada);
- `recipes.error.<código>`, um por código de `RECIPE_ERROR_CODES` (`invalid_request`, `unknown_food`, `restricted_food`, `needs_cooking`, `target_unreachable`, `unauthorized`, `onboarding_required`, `rate_limited`, `quota_exceeded`, `generation_failed`, `service_unavailable`);
- `recipes.retry` (houve segunda tentativa), `recipes.retry_skipped` (não arrancou por causa do prazo de 14 s), `recipes.slow` (receita nova com mais de 10 s de modelo), `recipes.5xx` (exceção em `POST /api/v1/recipes`; a resposta continua a ser a do Next);
- `auth.400`, `auth.401`, `auth.403`, `auth.404`, `auth.413`, `auth.429` e `auth.5xx` (respostas de `/api/auth/*`, os 5xx e as exceções juntos);
- `actions.rejected` (Server Action devolveu `ok: false`) e `actions.error` (lançou uma exceção), via `countedAction` (`src/server/actions/shared.ts`);
- `alerts.<nome>`: um alerta de hora a hora saiu (ver abaixo).

**Alertas** (decidido a 18/12/2026): o backoffice só mostra os problemas a quem o abre. Por isso, o cron de hora a hora avalia os contadores de hoje e de ontem (UTC) com as mesmas regras do backoffice, que vivem num só sítio (`src/domain/ops-alerts.ts`): algum erro do servidor, mais de 5% das receitas pedidas ao modelo falhadas ou mais de 10% das novas lentas (as duas só com 10 receitas ou mais, para não alertar por 1 em 3), ou o limite global atingido. Cada alerta sai no máximo uma vez por dia (o envio conta como `alerts.<nome>`) e vai sempre para os registos do Worker (`ops_alert`, só nomes); por email também, quando o ambiente tem o binding `ALERTS` (Email Routing) e `ALERT_TO`/`ALERT_FROM` (`docs/setup.md`). O email não leva dados pessoais.

## 13. Backoffice

Worker próprio (`admin/`, `admin.protein-plate.app`), com o mesmo modelo do Rejection Quest: Cloudflare Access + validação do token em cada pedido, lista de emails, HTML gerado no servidor sem JavaScript, leitura só com `SELECT` e três ações com CSRF (terminar sessões, apagar os dados de saúde a pedido, apagar conta). O Painel tem "Precisa de ti", os números principais com a variação face aos 7 dias anteriores, o funcionamento (contadores `ops_counters`, período de 7 a 90 dias), o crescimento (12 a 52 semanas), as pessoas ativas, a retenção por semana de registo, o funil de ativação e quantas pessoas ligam as calorias, todos a partir do que já está na base, sem rastreio novo. Utilizadores com ficha em separadores (sem peso nem alergias), receitas com pesquisa, filtros e ordem, e alimentos com pesquisa e página própria. Detalhes e configuração em `docs/backoffice.md`.
