# Arquitetura

Como o código está organizado, que camada pode depender de qual e onde pôr código novo. As regras de produto e de domínio estão em [`especificacao.md`](especificacao.md); aqui só a forma do código.

## Visão geral

Dois Workers na Cloudflare e uma base de dados:

```mermaid
flowchart LR
  browser([Browser]) --> app
  subgraph app [Worker da app · protein-plate.app]
    worker[worker/index.ts<br/>env, HSTS, cache, cron] --> next[Next.js 16 via OpenNext<br/>src/]
  end
  admin[Worker do backoffice · admin/<br/>Hono + Cloudflare Access] --> d1
  next --> d1[(D1 · UE)]
  next --> ai[Anthropic<br/>receitas]
  worker --> d1
  content[content/foods/*.json] -. build .-> next
  content -. seed .-> d1
```

- **App** (`src/`, `worker/`): Next.js 16 (App Router) compilado pelo OpenNext. `worker/index.ts` embrulha o Worker do OpenNext: recusa arrancar com variáveis inválidas, acrescenta HSTS e cache pública às receitas e corre a limpeza de hora a hora.
- **Backoffice** (`admin/`): Worker próprio, HTML gerado no servidor com Hono, atrás do Cloudflare Access, só leitura (exceto três ações: terminar sessões, apagar dados de saúde, apagar uma conta). Lê a mesma D1. Ver [`backoffice.md`](backoffice.md).
- **Conteúdo como código** (`content/foods/`): os alimentos são JSON versionado. O build gera um módulo TypeScript tipado (`src/content/foods.generated.ts`) e o seed SQL da D1. A proteína é sempre calculada a partir daqui, nunca vem da IA.

## Estrutura do repositório

```text
.github/workflows/   CI (check + e2e + deploy staging), deploy de produção, Lighthouse
admin/               backoffice (Worker próprio): src/{http,data,pages,ui}, test/ (ver backoffice.md)
content/foods/       fonte única dos alimentos (JSON, validado com Zod)
docs/                especificação, arquitetura, setup, backoffice, case study
migrations/          migrações da D1 (drizzle-kit; nunca editar uma já aplicada)
public/              assets estáticos: modelos 3D, imagens dos pratos, og, _headers
scripts/             ferramentas de linha de comandos (ver abaixo)
src/                 a app Next.js (ver Camadas)
tests/               e2e (Playwright), integração (D1 local real), unitários transversais
worker/              entrada do Worker da app (custom worker do OpenNext)
DESIGN.md, PRODUCT.md  sistema de design e contexto de produto (lidos pelo skill impeccable)
```

Na raiz ficam só os ficheiros de configuração que as ferramentas procuram lá (Next, OpenNext, Wrangler, Drizzle, ESLint, Prettier, Vitest, Playwright, Lighthouse CI, PostCSS, TypeScript) e o `cloudflare-env.d.ts` gerado por `npm run cf-typegen` (o CI confirma que está atualizado).

## Camadas de `src/`

```text
src/
  app/          rotas: páginas, layouts, Route Handlers, sitemap, robots, manifest
  features/     UI por funcionalidade: account, catalog, dev, landing, legal,
                meals, onboarding, plate-3d, recipes
  components/   UI partilhada: ui/ (Base UI), layout/ (inclui o logo.tsx), protein/, wheel/, seo/,
                food-picker/, ui-icon.tsx (o mapa único de ícones), option-card.tsx
  server/       só no servidor: actions/, ai/, auth/, db/, http/,
                recipes/, services/, env.ts, log.ts
  content/      o catálogo: foods.generated.ts, food-models.generated.ts, food-images.generated.ts,
                catalog.ts, food-images.ts (o prato de uma refeição ou receita)
  domain/       regras puras e contratos Zod (contracts/), com os testes ao lado; one-of.ts
                (isOneOf, a guarda das listas fechadas)
  lib/          utilitários partilhados: env (schema), seo, site, search, cn, easing, auth
  i18n/         routing e navegação do next-intl; app-config.ts tipa o Locale e as mensagens
                (as chaves de t() são verificadas pelo TypeScript)
  messages/     pt.json e en.json
```

### Quem pode importar o quê

```mermaid
flowchart TD
  app --> features & server
  features --> components
  features -- "só Server Actions" --> actions[server/actions]
  server --> content
  components & features --> content
  content --> domain
  components & features & server & app --> lib & i18n & domain
```

| Camada | Tem | Pode importar | Nunca importa |
| --- | --- | --- | --- |
| `domain/` | Regras puras (meta, refeições, proteína, dia exemplo, receitas), contratos Zod | só `domain/` e `zod` | React, Next, `node:*`, qualquer outra camada (os testes podem usar o catálogo real) |
| `content/` | O catálogo tipado (gerado) e os acessores (`CATALOG`, `FOOD_INDEX`, `foodName`…) | `domain/`, `lib/`, `i18n/` | `server/`, `features/`, `components/`, `app/` |
| `lib/` | Utilitários sem I/O do servidor | `domain/`, `i18n/` | `server/`, `features/`, `components/`, `app/`, `content/` |
| `components/` | UI reutilizada por várias funcionalidades, ou peça do sistema de design que está na montra `/dev/ui` (`features/dev/ui-showcase.tsx`) | `lib/`, `domain/`, `content/`, `i18n/` | `features/`, `server/`, `app/` |
| `features/` | UI de uma funcionalidade (Client e Server Components) | `components/`, `lib/`, `domain/`, `content/`, `i18n/`, `server/actions/`, as entradas públicas do `plate-3d` | `app/`, o resto de `server/` e outras features |
| `server/` | D1, auth, IA, serviços, Server Actions, helpers HTTP | `domain/`, `content/`, `lib/`, `i18n/` | `features/`, `components/`, `app/` |
| `app/` | Rotas finas: sessão, dados do servidor, composição das features | tudo | — |

Estas regras estão no `eslint.config.mjs` (`no-restricted-imports` por camada): o `npm run lint` falha quando uma importação as quebra. Entre camadas importa-se sempre por `@/`: as regras só veem o alias, por isso um import relativo que sai da camada (`../../server/…`, ou `../server/…` a partir do topo de uma camada) também falha. O esbuild do Worker resolve o `@/` pelo `tsconfig.json`, por isso o mesmo vale para os módulos que o cron usa. Os tipos partilhados entre o servidor e o browser (por exemplo `ClientProfile`) vivem em `domain/contracts/`, não numa feature.

Regras à parte, também no ESLint:

- Uma feature não importa outra: o que passa a servir duas sobe para `components/` (foi o caso do `FoodPicker` e do `OptionCard`, do formulário de boas-vindas para as receitas). A exceção é o `plate-3d`, que só a página inicial usa (desde o redesign de 18/12/2026), e só pelas suas entradas públicas (`lazy-plate`, `support`, `view`). Dentro da própria feature importa-se com caminhos relativos.
- O `three` só se importa em `features/plate-3d/plate-3d.tsx` e `scene/`; o resto usa o `LazyPlate3D`, para o chunk do 3D nunca entrar no JavaScript de outra página.
- Os módulos de `server/` que dependem do Next ou do pedido (`env.ts`, `db/client.ts`, `auth/guard.ts`, `auth/session.ts`…) importam `server-only`. Os que também correm no cron do Worker ou nos scripts (`db/client-core.ts`, `log.ts`, `services/cleanup.ts`, `recipes/model-call.ts`, `recipes/recipe-rules.ts`…) não o podem importar (o `server-only` rebenta fora do Next); a regra das camadas impede na mesma que o browser lhes chegue.

### Dentro de `server/`

| Pasta | O que tem |
| --- | --- |
| `actions/` | Server Actions (a única porta do browser para escritas): Zod à entrada, user id só da sessão. Por assunto, como os serviços: `account.ts` (termos, consentimento, preferências, exportação), `day.ts` (os alimentos das refeições), `recipes.ts` (guardar, usar numa refeição, voltar aos alimentos), `demo.ts` (entrar e sair da conta demo). `shared.ts` (sem `"use server"`) tem o `Result`, as recusas comuns e o `countedAction` |
| `auth/` | Better Auth (config, allowlist de endpoints, Apple ES256, sessão em cache num cookie cifrado: ADR 0003), `guard.ts` e `session.ts` |
| `db/` | Schema Drizzle, cliente por pedido (`client.ts`) e o cliente sem Next (`client-core.ts`, para o cron) |
| `ai/` | Modelo e prompts versionados (`prompts/recipe.vN.ts`) |
| `recipes/` | Geração de receitas (uma e o dia completo: `planRecipeDay` no pedido, `runPendingMeals` depois da resposta, com o estado em `day-jobs.ts`), biblioteca, regras depois do modelo, leituras (`queries.ts`) |
| `services/` | A conta, por assunto: `profile.ts` (perfil, consentimento) ← `day.ts` (os alimentos das refeições), `meal-recipes.ts` (a receita de cada refeição e as da pessoa), `preferences.ts` (o formulário muda perfil e dia), `user-recipes.ts` (guardadas, histórico), `data-export.ts` (RGPD), `demo.ts` (montar e repor a conta demo, também no cron). E quotas (`quota.ts`: `recipeQuota` decide a chave e o limite, por conta ou, na demo, por visitante), limpeza e contadores do funcionamento (`ops-counters.ts`, `request-ops.ts`: os dos Route Handlers e das actions) |
| `http/` | Helpers dos Route Handlers: origem do pedido, leitura do corpo com limites |
| `log.ts` | Os registos (Workers Logs): uma linha JSON por evento, `withContext` junta a rota e o id do pedido, `errorName` (de um erro só sai o nome). Todo o registo do servidor e do Worker passa por aqui |

## Fluxos principais

**Gerar uma receita** (`POST /api/v1/recipes`): `app/api/v1/recipes/route.ts` → `server/http/read-body.ts` (origem, tamanho, JSON) → contrato Zod (`domain/contracts/recipe.ts`) → sessão → `server/recipes/generate.ts`: base completada pela app (`domain/recipe-base.ts`) → rate limiting → cache → biblioteca (`server/recipes/library.ts`) → quotas (`server/services/quota.ts`) → modelo (`server/recipes/model-call.ts`, prompt em `server/ai/`) → `server/recipes/recipe-rules.ts` valida e a proteína é calculada pela app (`domain/protein.ts`) → D1 → `server/services/request-ops.ts` conta o resultado.

**Mudar os alimentos de uma refeição** (`/refeicoes`): `features/meals/use-day.ts` aplica a mudança logo no ecrã e chama `saveDayAction` (`server/actions/day.ts`), que valida com Zod, confirma a ownership pela sessão e grava em `server/services/day.ts`.

**A receita de uma refeição** (ADR 0009): `features/meals/use-meal-recipes.ts` grava primeiro o que falta dos alimentos e pede a receita com eles (`POST /api/v1/recipes`, ou `/day` para várias); a rota põe-na na refeição (`setMealRecipe`, `server/services/meal-recipes.ts`) e a página volta a ler-se (`router.refresh`). "Voltar aos alimentos" é `removeMealRecipesAction`; "Usar receita", na página de uma receita, é `putRecipeInMealAction`. Os alimentos nunca mudam por causa de uma receita, e uma receita sai quando os alimentos da sua refeição mudam (`changedMeals`, em `domain/plan.ts`).

**Conteúdo dos alimentos:** `content/foods/*.json` → `npm run content:check` (Zod) → `npm run content:build` → `src/content/foods.generated.ts` (o build da app) e `.seed/foods.sql` (`npm run db:seed:local`).

## Testes

| Onde | O quê |
| --- | --- |
| `src/**/*.test.ts` | Unitários ao lado do código: o domínio (com fast-check; cobertura de `src/domain`) e a lógica das features, que vive em módulos sem React (`recipe-request.ts`, `catalog-filters.ts`, `onboarding/draft.ts`) |
| `tests/unit/` | Unitários transversais: mensagens pt/en coerentes, modelos 3D existentes |
| `tests/integration/` | Serviços e rotas contra uma D1 local real, com duas pessoas por rota |
| `tests/e2e/` | Playwright contra o `preview` (o Worker como em produção), com axe |
| `admin/test/` | O backoffice no runtime dos Workers (`npm run admin:test`) |

## Scripts

| Pasta | Scripts |
| --- | --- |
| `scripts/content/` | `check.ts` e `build.ts` (validação e geração do catálogo), `catalog.ts` e `generate.ts` (partilhados com os testes) |
| `scripts/assets/` | `fetch-food-models.ts` (modelos 3D), `render-food-images.ts` (imagens dos pratos, a partir dos modelos), `og-images.mjs` |
| `scripts/recipes/` | `eval.ts` (avaliações contra o modelo real), `library-generate.ts` (biblioteca pela Batch API) |
| `scripts/dev/` | `session.ts`: pessoa e sessão na D1 local (`npm run dev:session -- <email>`) |

Cada script tem um comando no `package.json`; usa o comando, não o caminho.

## Onde pôr código novo

1. Uma regra de nutrição, de refeições ou de receitas sem I/O → `src/domain/`, com teste ao lado.
2. Uma forma de dados que cruza o servidor e o browser → `src/domain/contracts/` (schema Zod e tipo). O que o browser valida usa `zod/mini` (por exemplo `recipe-response.ts`, as respostas das rotas das receitas), para o bundle levar só as verificações usadas.
3. Uma leitura ou escrita na D1 → `src/server/services/` (ou `server/recipes/` se for das receitas); se o browser a pede, uma Server Action em `server/actions/`.
4. Um ecrã ou parte de um ecrã → `src/features/<funcionalidade>/`; se passar a servir duas funcionalidades, sobe para `src/components/`. Também vai para `components/` uma peça do sistema de design (os cartões, os chips, o progresso da meta…), mesmo que só uma feature a use: entra na montra `/dev/ui`, onde se vê em claro e escuro. O que não é nenhuma das duas coisas fica na feature. As regras do ecrã (filtros, valores iniciais, o corpo de um pedido) vão para um módulo `.ts` sem React ao lado, com testes; o componente fica com o estado e o JSX. Um componente acima de ~250 linhas parte-se em peças.
5. Uma página → `src/app/[locale]/(site|app)/…`, fina: lê a sessão e os dados, compõe a feature.
6. Texto novo → `src/messages/pt.json` e `en.json`.

## Decisões

- **Domínio plano.** Os módulos são pequenos e dependem uns dos outros (`food` usa `meals`, quase tudo usa `food` e `protein`, `preferences` e `calories` usam módulos das receitas). Subpastas criavam ciclos entre pastas sem tornar nada mais fácil de encontrar; os nomes com prefixo (`recipe-*`) já agrupam.
- **Sem ficheiros barril (`index.ts`).** Importa-se o módulo exato: os barris escondem dependências, atrapalham o tree-shaking e já houve um caso em que um import indireto meteu o `three` no chunk de outra página.
- **O catálogo é uma camada (`content/`), não uma feature.** É usado pelas páginas, pelas features, pelo servidor, pelos testes e pelo backoffice; antes vivia em `features/catalog/` e obrigava o servidor a importar de uma feature.
- **Testes ao lado do código**, exceto os que precisam de infraestrutura (D1, browser) ou cruzam várias camadas.
