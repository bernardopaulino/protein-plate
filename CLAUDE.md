# Protein Plate

**Protein Plate** — "Protein without the diet" — é uma web app (mobile no futuro) que mostra que atingir a meta diária de proteína é fácil com comida de verdade: a pessoa entra (Google ou Apple), responde a um formulário curto (meta, refeições e treino, restrições, alimentos de que gosta, cozinha), vê um dia completo com os seus alimentos que já atinge a meta, ajusta porções reais e gera receitas por IA feitas para ela. Sem dieta, sem contar calorias. Projeto de portefólio do Bernardo (procura de emprego em JS/React/Next.js).

## Documentos do projeto

| Ficheiro | Para quê |
| --- | --- |
| `docs/README.md` | Índice de toda a documentação. |
| `docs/especificacao.md` | Fonte de verdade: regras de domínio, dados, API, segurança, design. Ler a secção relevante antes de cada tarefa. |
| `docs/arquitetura.md` | Camadas de `src/`, quem pode importar o quê (verificado pelo ESLint), fluxos e onde pôr código novo. Ler antes de criar ficheiros ou pastas. |
| `docs/setup.md` | Contas, segredos e ambientes a configurar. |
| `docs/backoffice.md` | O backoffice (`admin/`): o que mostra, privacidade, Access, código. |
| `PRODUCT.md` / `DESIGN.md` | Contexto de produto e sistema de design (lidos pelo skill impeccable; ficam na raiz). |
| `docs/alimentos.csv` | Lista aprovada de 168 alimentos (nomes, categoria, papel, processamento, porção típica). Os valores nutricionais vêm da TCA do INSA durante a curadoria. |

Quando uma decisão mudar, atualiza `docs/especificacao.md` no mesmo commit; quando mudar a forma do código (camada, pasta, regra de importação), atualiza `docs/arquitetura.md`.

## Stack

- **Next.js 16** (App Router, TypeScript `strict`) em **Cloudflare Workers** via `@opennextjs/cloudflare` (runtime Node.js, `nodejs_compat`).
- **Cloudflare D1** (jurisdição UE) + **Drizzle ORM** + `drizzle-kit`; migrações aplicadas com Wrangler.
- **Better Auth 1.7**: login só Google e Apple (OAuth web), adaptador Drizzle (SQLite).
- **AI SDK 6** + `@ai-sdk/anthropic`, modelo em `AI_MODEL` (por defeito `claude-haiku-5-5`). Usar `generateText` com `output: Output.object({ schema })`; `generateObject` está descontinuado.
- **Tailwind v4** + **Base UI** (`@base-ui/react`, sem estilos próprios) para o que precisa de teclado e foco: escolhas, separadores, interruptor, folha inferior e diálogo. Componentes nossos em `components/ui/`, ícones Lucide, fonte com `next/font` (Geist). Design "calmo e centrado nos dados" em `DESIGN.md`.
- **next-intl**: português sem prefixo; inglês em `/en` (publicado, mesmos caminhos). Rotas em `src/app/[locale]`; todo o texto novo vai para `pt.json` e `en.json`.
- **Zod 4**, **Vitest** (+ fast-check), **Playwright**, **axe-core**, Lighthouse CI.
- Cloudflare: binding de rate limiting, cron horário (custom worker do OpenNext).

Antes de instalar, confirma as versões estáveis atuais e fixa-as no lockfile.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Next.js em desenvolvimento com bindings locais |
| `npm run preview` | Build OpenNext + Worker local com Wrangler (igual a produção) |
| `npm run lint` / `typecheck` / `knip` / `test` / `test:e2e` | Qualidade (também no CI); `knip` encontra ficheiros, exportações e dependências sem uso |
| `npm run test:coverage` | Os mesmos testes com cobertura: o domínio fica a 100% (o CI corre este) |
| `npm run db:generate` | Gera migração a partir do schema Drizzle |
| `npm run db:migrate:local` / `:staging` / `:production` | Aplica migrações |
| `npm run content:check` | Valida `content/foods/*.json` com Zod |
| `npm run content:build` | Gera seed SQL e módulo TypeScript tipado dos alimentos |
| `npm run db:seed:local` | Carrega o seed na D1 local |
| `npm run eval:recipes` | Avaliações da IA contra o modelo real |
| `npm run dev:session -- [email]` | Pessoa e sessão na D1 local (cookie para testar sem OAuth) |
| `npm run admin:dev` / `admin:test` / `admin:typecheck` | Backoffice em local, testes e tipos |
| `npm run cf-typegen` | Tipos dos bindings (`wrangler types`) |
| `npm run deploy:staging` / `deploy:production` | Deploys, sempre com ambiente explícito |

## Estrutura

Resumo; a árvore completa, as camadas e onde pôr código novo estão em `docs/arquitetura.md` (a fonte de verdade).

```text
src/
  app/[locale]/(site)/      landing, privacidade, termos
  app/[locale]/(app)/       entrar, comecar (formulário de boas-vindas), refeicoes, receitas/[id], alimentos, conta
  app/api/                  auth/[...all] (Better Auth), v1/recipes (POST), v1/recipes/day (POST e GET do job; os caminhos sem v1 são aliases), health
  features/                 UI por funcionalidade (account, catalog, dev, landing, legal, meals, onboarding, plate-3d, recipes)
  components/               UI partilhada ou do sistema de design: ui/ (botão, campos, folha, interruptor), layout/, protein/, wheel/, seo/, food-picker/
  server/                   só no servidor: actions, ai, auth, db, http, recipes, services, log.ts (registos)
  content/                  catálogo tipado (gerado de content/foods) e acessores (catalog.ts)
  domain/                   funções puras + testes, SEM I/O; contracts/ = schemas Zod partilhados
  lib/                      utilitários partilhados (env, seo, search, cn, auth)
  i18n/  messages/          next-intl; pt.json, en.json
content/foods/              fonte única dos alimentos (JSON)
admin/                      backoffice (Worker próprio, Cloudflare Access): src/{http,data,pages,ui}
scripts/                    content/, assets/, recipes/, dev/ (cada um com comando no package.json)
tests/                      e2e/, integration/ (D1 local real), unit/ (transversais)
migrations/  worker/  docs/
```

Camadas (o ESLint recusa o resto): `app` → `features` → `components`; `features` só chegam ao servidor por `server/actions` e não importam outras features (exceto as entradas públicas do `plate-3d`); entre camadas importa-se por `@/`; `server` nunca importa UI; `content` → `domain`; `domain` não importa nenhuma outra camada. Tipos partilhados entre servidor e browser vão para `domain/contracts/`.

## Regras que nunca se quebram

1. **A proteína é sempre calculada pela app** a partir de `content/foods`. Nunca vem do modelo de IA.
2. **User ID só da sessão.** Ownership verificada antes de cada escrita. Zod em todas as fronteiras, incluindo Server Actions.
3. **Dados de saúde só com consentimento.** O peso e as alergias só se guardam com consentimento explícito, nunca vão para a IA nem aparecem por pessoa no backoffice.
4. **Cliente Drizzle por pedido**, a partir de `getCloudflareContext().env.DB`; nunca global.
5. **Sem dados pessoais nos logs** (corpos de pedidos, emails, IPs). O IP só existe como HMAC diário, para quotas.
6. **Comida de verdade:** o catálogo não tem ultraprocessados, exceto os ids na lista de exceções (whey).
7. **Copy em português de Portugal**, tratamento por tu, zero culpa: nunca vermelho nem "falhaste" ligados à nutrição.
8. **Acessibilidade WCAG 2.2 AA**; respeitar `prefers-reduced-motion`.
9. **Migrações compatíveis com a versão anterior**; nunca editar uma migração já aplicada.
10. **Segredos só em `.dev.vars` e `wrangler secret`**; o Worker não arranca sem segredos válidos (env validado com Zod).

## Forma de trabalhar

- No início de cada sessão: lê a secção relevante da especificação, mostra um plano curto e espera confirmação. Depois implementa a sessão completa sem parar a cada ficheiro.
- Pergunta quando houver ambiguidade em vez de assumir.
- Código e comentários em inglês (sem referências a secções da especificação, que mudam); textos da UI em `src/messages/pt.json` e `src/messages/en.json` (inglês dos EUA).
- Sem casts para calar o TypeScript (`as X`, `!`): valores de fora (formulários, storage, D1, respostas) passam por Zod ou por guardas (`isOneOf`, `isMeal`…).
- Commits pequenos com Conventional Commits; `lint`, `typecheck` e `test` verdes antes de cada commit.
- Reutiliza os padrões do Rejection Quest (`rejection-quest-api`): allowlist de endpoints do Better Auth, testes de integração numa D1 local real com dois utilizadores por rota, cron de limpeza, client secret ES256 da Apple, sessões sem IP nem user agent.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
