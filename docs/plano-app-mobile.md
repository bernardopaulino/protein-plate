# Plano da app mobile (React Native + Expo)

19/12/2026. Plano completo para construir a app do Protein Plate sobre o backend que já existe. Parte da [auditoria](auditoria-app-mobile.md) e segue a especificação (`especificacao.md`), que continua a ser a fonte de verdade das regras. As versões citadas são as estáveis de hoje: confirma-as antes de instalar (`npx expo install` escolhe as compatíveis com o SDK).

## 1. Decisões

As quatro primeiras estavam em aberto na auditoria. Este plano usa a opção recomendada; se escolheres outra, mudam as secções indicadas.

| # | Decisão | Neste plano | Muda o quê, se for a outra |
| --- | --- | --- | --- |
| D1 | Login da app | `@better-auth/expo` (sessão no `expo-secure-store`, o mesmo cookie da web) | Com `bearer`: secções 5.3 e 6.4 |
| D2 | Onde vive a app | Monorepo neste repositório (npm workspaces) | Com repositório próprio: o `core` passa a ser um pacote publicado (secção 4) |
| D3 | Plataformas | iOS e Android desde o início, com o iOS a guiar o design | Só uma: menos contas e menos testes nas fases 9 e 10 |
| D4 | Sem rede | Só leitura do último dia e do livro guardados | Sem nada: sai o persister da secção 6.5 |
| D5 | Stack de UI | `StyleSheet` com os tokens do `core`, sem NativeWind (a versão 4 usa o Tailwind 3 e a web está no 4) | — |
| D6 | Navegação | Expo Router, três separadores como na web: Hoje, Explorar, Perfil | — |
| D7 | Dados | TanStack Query + cliente da API tipado no `core` (Zod nas respostas) | — |
| D8 | Testes | Vitest no `core`, Jest (`jest-expo`) + Testing Library na app, Maestro para os fluxos | — |
| D9 | Fora da app | Prato 3D, página inicial de marketing, SEO, backoffice | — |
| D10 | Notificações | Nenhuma na v1. Depois, só úteis ("O teu dia de receitas está pronto"), nunca de cobrança | — |

As regras que nunca se quebram (CLAUDE.md) valem igual na app, com dois acréscimos: o token de sessão só no `expo-secure-store` (nunca no AsyncStorage), e nenhum dado de saúde no cache persistido (secção 6.5).

## 2. Âmbito da v1

**Entra** (o mesmo produto, tal como está na web):

- Entrar com Apple ou Google, e o modo demo (também serve à revisão da App Store).
- Formulário de boas-vindas (3 passos) e as preferências (6 passos).
- Hoje: agenda das refeições, a refeição aberta numa folha inferior, stepper de meia porção, adicionar alimento, "Para fechar a meta", recomeçar com um dia exemplo, interruptor das calorias.
- A tua semana: "Comi isto hoje", atualizar, tirar a marca.
- Explorar: catálogo com grupos, filtros e pesquisa; detalhe do alimento com "Adicionar ao meu dia".
- Receitas: nova receita, o dia todo (job com polling), página da receita, livro (Guardadas e Recentes), favoritas, "Pôr no meu dia", partilhar (link da web).
- Perfil: preferências, exportar, sair, apagar conta, privacidade e termos.
- PT e EN, modo claro e escuro, VoiceOver e TalkBack, tamanho de letra do sistema, `reduce motion`.

**Não entra:** prato 3D, página inicial de marketing, notificações, widgets, edição sem rede, Apple Health ou Google Fit, compras dentro da app.

**Critério de sucesso** (o do MVP, agora na app): uma pessoa nova chega, em menos de 2 minutos depois de entrar, a um dia que atinge a meta com os alimentos de que gosta.

## 3. Arquitetura

```text
┌─────────────────────────────┐      ┌─────────────────────────────┐
│ apps/web (Next.js, atual)   │      │ apps/mobile (Expo)          │
│ Server Components + Actions │      │ Expo Router + TanStack Query│
└──────────────┬──────────────┘      └──────────────┬──────────────┘
               │ importa                            │ importa + HTTPS /api/v1
               ▼                                    ▼
        ┌──────────────────────────────────────────────────┐
        │ packages/core: domínio, contratos Zod, catálogo  │
        │ gerado, tokens de design, mensagens, cliente API │
        └──────────────────────────────────────────────────┘
               ▲
               │ (o Worker é o apps/web: as rotas /api/v1 e os serviços vivem lá)
        Cloudflare Worker ── D1 (UE)
```

- O Worker continua a ser um só: as rotas `/api/v1` novas vivem no `apps/web` e chamam os mesmos serviços que as Server Actions. Não há um "backend da app" à parte.
- A web não passa a usar a API: continua com Server Actions. Os dois caminhos chamam as mesmas funções de serviço, e os testes de integração cobrem as rotas.
- A app nunca calcula nada que o servidor não aceite: usa as mesmas funções do domínio (a proteína do ecrã é a mesma que o servidor grava).

## 4. Monorepo

### Estrutura

```text
apps/
  web/          o projeto Next atual (src/, worker/, migrations/, admin/ continuam aqui ou na raiz; ver abaixo)
  mobile/       a app Expo
packages/
  core/
    src/domain/        o atual src/domain (com contracts/)
    src/content/       foods.generated.ts e catalog.ts (sem o food-models, que é só da web)
    src/catalog/       catalog-filters, catalog-index sem ícones, normalizeSearch (hoje em features/ e lib/)
    src/onboarding/    draft.ts (hoje em features/onboarding)
    src/day/           a fila de gravação do dia, sem React nem Server Action (hoje dentro de use-day.ts)
    src/api/           cliente tipado das rotas /api/v1 (fetch + Zod), usado só pela app
    src/tokens.ts      cores, raios, escala tipográfica (do DESIGN.md), claro e escuro
    messages/          pt.json, en.json (a web passa a importá-los daqui)
```

- **O que fica onde.** O que tem migrações, `wrangler.jsonc` e o `worker/` acompanha o Next. A forma mais barata é manter o Next na raiz e acrescentar só `apps/mobile` e `packages/core`. Mover o Next para `apps/web` arruma melhor, mas mexe em todos os caminhos do CI, do OpenNext e do Wrangler. Recomendo começar com o Next na raiz e decidir depois.
- **Imports.** A web importa `@protein-plate/core/...` (o pacote, por workspace, sem build: o Next e o Metro transpilam TypeScript). O alias `@/domain` deixa de existir: um codemod troca os imports.
- **ESLint.** A regra das camadas passa a dizer: `packages/core` não importa nada da web nem da app, e não importa React (exceto `src/day`, se a fila virar hook; preferível ficar sem React e ter o hook na app).
- **Cobertura.** Os 100% do domínio passam para o `packages/core`, no mesmo `test:coverage`.
- **knip e CI.** O `knip` aprende os workspaces. O CI da web corre como hoje; o da app corre só quando `apps/mobile` ou `packages/core` mudam.
- **Metro.** O `metro.config.js` da app vê a raiz do monorepo (`watchFolders`) e resolve o `core` pelo workspace. O SDK atual já suporta monorepos sem configuração extra na maioria dos casos: confirmar no esqueleto (fase 4).

## 5. Backend

### 5.1 Rotas novas em `/api/v1`

Todas com: id só da sessão, Zod à entrada (`strict`), verificação de dono, `Cache-Control: no-store`, limites de tamanho do corpo, uma métrica em `ops_counters` por resultado, e testes de integração na D1 local com dois utilizadores. Os erros seguem a forma que já existe: `{ ok: false, code }` com o estado HTTP certo (400, 401, 403, 404, 409, 429).

| Rota | Corpo ou parâmetros | Resposta | Serviço |
| --- | --- | --- | --- |
| `GET /api/v1/me` | — | `{ user: { name }, profile \| null, onboarded, isDemo, showKcal }` (o perfil já no formato de `toClientProfile`) | `loadProfile`, `toClientProfile` |
| `POST /api/v1/consent` | `{ version }` | `{ token }` (ver 5.3) | novo |
| `POST /api/v1/me/welcome` | — | `{ onboarded }` (regista o consentimento da conta nova) | `recordConsent` |
| `PUT /api/v1/me/preferences` | `preferencesInputSchema` | o perfil novo | `savePreferences` |
| `PATCH /api/v1/me` | `{ showKcal }` | `{ ok }` | `setShowKcal` |
| `GET /api/v1/day` | — | `{ items, revision, mealRecipes }` | `loadDayState`, `loadMealRecipes` |
| `PUT /api/v1/day` | `saveDayInputSchema` (`items`, `revision`) | 200 com a nova `revision`, ou 409 com o dia mais recente | `saveDayItems` |
| `POST /api/v1/day/items` | `addToDayInputSchema` | `{ ok }` | `addDayItem` |
| `POST /api/v1/day/recipes` | `{ recipeId, meal }` ou `{ jobId }` | `{ ok }` | `applyRecipeToDay`, `applyRecipesToDay` |
| `GET /api/v1/days?from=&to=` | datas locais (máx. 31 dias) | os dias marcados | `loadDayLogs` |
| `PUT /api/v1/days/<date>` | `{ revision }` | o dia marcado, ou 409 `stale` | `logDay` |
| `DELETE /api/v1/days/<date>` | — | `{ ok }` | `unlogDay` |
| `GET /api/v1/recipes/<id>` | — | a receita com ingredientes e proteína calculada (pública, como a página) | `getRecipe` |
| `GET /api/v1/recipes?list=saved\|recent&meal=` | — | lista resumida | `listSavedRecipes`, `listRecentRecipes` |
| `GET /api/v1/recipes/<id>/state` | — | `{ saved, favorite }` | `recipeStateFor` |
| `PUT` / `DELETE /api/v1/recipes/<id>/saved` | — | `{ ok }` | `setRecipeSaved` |
| `PUT` / `DELETE /api/v1/recipes/<id>/favorite` | — | `{ ok }` | `setRecipeFavorite` |
| `GET /api/v1/quota` | — | `{ limit, used, remaining }` | `recipeQuota` |
| `GET /api/v1/export` | — | o mesmo JSON do "Exportar" | `exportUserData` |
| `GET /api/v1/foods` | `If-None-Match` | `{ version, foods }` com `ETag` = `FOOD_DATA_VERSION`; 304 se igual | `foods.generated.ts` |
| `POST /api/v1/demo` | — | a sessão demo (ver 5.3) | `createDemoSession` |

Já existem e não mudam: `POST /api/v1/recipes`, `POST /api/v1/recipes/day`, `GET /api/v1/recipes/day/<jobId>`, e apagar a conta por `/api/auth/delete-user`.

Os contratos de cada rota (pedido e resposta) ficam em `packages/core/src/domain/contracts/`, com respostas em `zod/mini` (como `recipe-response.ts`), porque a app também as lê.

### 5.2 Versões e compatibilidade

- **Cabeçalho `X-App-Version`** (por exemplo `ios/1.0.0`): a app manda-o em todos os pedidos. O Worker conta `api.client.<plataforma>.<major>` em `ops_counters` (nomes num conjunto fixo, em `OPS_METRICS`). É isto que diz quando a `/api/v1` pode sair.
- **Versão mínima:** `GET /api/v1/me` devolve `minAppVersion` (uma variável do Worker). Abaixo dela, a app mostra um ecrã para atualizar. Só se usa se uma mudança partir a v1 sem alternativa.
- **Catálogo:** a app traz o catálogo no pacote e, ao abrir, faz `GET /api/v1/foods` com o `ETag` da versão que tem. Se mudou, guarda o novo (não é dado pessoal, pode ir para o cache persistido) e o domínio passa a usá-lo. O servidor continua a recusar alimentos que não conhece (`unknown_food`): a app trata esse código atualizando o catálogo.
- **Mudanças incompatíveis** vão para `/api/v2` (ADR 0007). Acrescentar campos às respostas não é incompatível: os schemas da app ignoram campos a mais (sem `strict` nas respostas).

### 5.3 Login para a app

**Servidor** (`src/server/auth/auth.ts` e `config.ts`):

1. Plugin `expo()` de `@better-auth/expo` (versão a par do `better-auth`; hoje 1.7.31, por isso o `better-auth` sobe também).
2. `trustedOrigins` com o esquema da app: `proteinplate://` (e `proteinplate-staging://` no staging).
3. Provider `apple` com `appBundleIdentifier` (o bundle id da app). O login web continua com o Services ID.
4. Provider `google` a aceitar os `idToken` dos clientes iOS e Android. Com o `@react-native-google-signin/google-signin`, se o `webClientId` for o cliente web atual, a audiência do `idToken` é a do cliente web e o servidor não precisa de mais nada. Confirmar no spike.
5. O hook que recusa `idToken` passa a recusá-lo só quando o pedido não vem da app (o plugin Expo marca a origem). O browser continua sem poder usar `idToken`.
6. Allowlist: acrescentar só o que a app usa (por exemplo `POST /sign-in/social` com `idToken` já está; confirmar se o plugin usa outros caminhos, como o `expo-authorization-proxy`, e abrir só esses).
7. **Consentimento:** `POST /api/v1/consent` devolve um token curto (10 min), assinado com uma chave derivada do `BETTER_AUTH_SECRET` (HMAC, `{ v: CONSENT_VERSION, exp }`). O hook de `requestSignUp` aceita o cookie `pp_consent` (web) ou esse token num cabeçalho `x-pp-consent` (app). O resto da criação de conta não muda.
8. **Demo:** `POST /api/v1/demo` cria a conta demo como hoje. Por confirmar no spike: se o `expoClient` guarda o cookie vindo de uma rota fora de `/api/auth`. Se não guardar, a demo passa a ser um endpoint do Better Auth (um plugin pequeno nosso) para o cookie seguir o caminho normal.
9. **Apagar conta:** sem mudanças no servidor. A app faz o login nativo outra vez (sessão fresca) e chama `deleteUser` logo a seguir.

**App:** `createAuthClient` com `expoClient({ scheme, storagePrefix: "pp", storage: SecureStore })`. Apple com `expo-apple-authentication` (nonce gerado na app e enviado com o `idToken`), Google com `@react-native-google-signin/google-signin`. Os dois só funcionam num development build (não no Expo Go).

**Configuração externa:**

- Apple: ativar "Sign in with Apple" no App ID (já existe, do login web) e criar os bundle ids `app.proteinplate` e `app.proteinplate.staging`.
- Google Cloud: clientes OAuth iOS (bundle id) e Android (package name + SHA-1 da chave de assinatura do EAS e da Play).
- Segredos novos no Worker: nenhum, se o `webClientId` resolver a audiência. Variáveis novas: `APPLE_APP_BUNDLE_ID`, `MIN_APP_VERSION`.

### 5.4 Links

- **Universal links (iOS) e App Links (Android)** para `/receitas/<id>`: partilhar uma receita abre a app, se estiver instalada. Ficheiros servidos pelo Worker: `/.well-known/apple-app-site-association` e `/.well-known/assetlinks.json` (estáticos em `public/.well-known`, com `Content-Type` certo no `_headers`).
- Ao entrar e na demo, o regresso à app é pelo esquema `proteinplate://`.

### 5.5 Mudanças na web que vêm junto

- `manifest.ts` com as cores atuais; ícones PNG (180, 192, 512 px) e `apple-touch-icon` em PNG.
- Especificação: tirar "registo diário e histórico" e "app mobile" de "Fora do MVP"; secção nova "App mobile" com a API, o login e as versões.
- `PRODUCT.md`: formulário com 3 passos; plataforma `web, ios, android`.
- `arquitetura.md`: o monorepo e as regras de importação novas.

## 6. A app

### 6.1 Navegação (Expo Router)

```text
apps/mobile/app/
  _layout.tsx                 fornecedores: tema, intl, QueryClient, sessão; ecrã de arranque até a sessão estar lida
  (auth)/
    entrar.tsx                Apple, Google, "Ver a app sem conta", termos
    bem-vindo.tsx             regista o consentimento (conta nova) e encaminha
  (onboarding)/
    comecar.tsx               os 3 passos, em modo de foco (sem separadores)
  (tabs)/
    _layout.tsx               Hoje · Explorar · Perfil
    hoje/index.tsx            agenda + "Para fechar a meta" + a tua semana
    hoje/adicionar.tsx        folha: pesquisar e adicionar alimento (modal)
    explorar/index.tsx        alternador Alimentos | Receitas (como na web)
    explorar/alimentos/[id].tsx
    explorar/receitas/nova.tsx
    explorar/receitas/dia.tsx
    explorar/receitas/dia/[jobId].tsx
    explorar/receitas/[id].tsx
    perfil/index.tsx          preferências, calorias, exportar, sair, apagar
    perfil/preferencias.tsx   os 6 passos
  legal/[doc].tsx             privacidade e termos (texto das mensagens, como na web)
  +not-found.tsx
```

- **Guardas:** sem sessão → `(auth)/entrar`; sem formulário concluído → `(onboarding)/comecar`. Faz-se no `_layout.tsx` com o `GET /api/v1/me`, sem esperar pela rede quando há uma resposta no cache.
- **Folha da refeição:** a refeição aberta do Hoje é uma folha inferior (`@gorhom/bottom-sheet`), como abaixo de 1280 px na web.
- **Links:** `proteinplate://receitas/<id>` e o universal link abrem `explorar/receitas/[id]`.

### 6.2 Ecrãs, da web para a app

| Ecrã | Web | Na app | Notas |
| --- | --- | --- | --- |
| Entrar | `features/account/sign-in.tsx` | `(auth)/entrar` | Botão da Apple com o componente oficial (`AppleAuthenticationButton`), obrigatório pelas regras da Apple |
| Boas-vindas | `onboarding-wizard.tsx`, `draft.ts` | `(onboarding)/comecar` | `draft.ts` passa para o `core`; a UI é nova. Consentimento do peso e das alergias igual |
| Hoje | `day-view.tsx`, `meal-row.tsx`, `meal-panel.tsx`, `use-day.ts` | `hoje/index` + folha | A fila de gravação sai de `use-day.ts` para o `core` (debounce 500 ms, um pedido de cada vez, conflito → mostra o dia mais recente com a mesma mensagem). Grava ao ir para segundo plano (`AppState`) |
| Adicionar alimento | `add-food-drawer.tsx` | `hoje/adicionar` | Os favoritos e os mais fáceis primeiro; só alimentos permitidos (`isAllowed` do `core`) |
| A tua semana | `day-log.tsx` | dentro do Hoje | Data local do telemóvel (`Intl` / `Date`), como o browser |
| Catálogo | `catalog-browser.tsx`, `catalog-filters.ts` | `explorar/index` | Filtros e pesquisa do `core`; lista virtualizada (`FlatList` ou `FlashList`) |
| Detalhe | `food-detail.tsx`, `add-to-day.tsx` | `explorar/alimentos/[id]` | "Calorias" fechado, como na web |
| Nova receita | `features/recipes` | `explorar/receitas/nova` | "Mais opções" fechado; seletor de alimentos por grupos (o mesmo do formulário) |
| O dia todo | `/receitas/dia`, `/receitas/dia/ver` | `explorar/receitas/dia`, `[jobId]` | Polling a cada 1,5 s com `refetchInterval` enquanto `done` for falso; para em segundo plano |
| Receita | `/receitas/[id]` | `explorar/receitas/[id]` | Partilhar com o `Share` nativo e o link da web |
| Livro | `/receitas` | `explorar/index` (Receitas) | Guardadas e Recentes, filtro por refeição, "Só favoritas" |
| Conta | `account-view.tsx` | `perfil/index` | Exportar: grava o JSON e abre a folha de partilha do sistema |

### 6.3 Design

- **Tokens** no `core` (`tokens.ts`), a partir do `DESIGN.md`: as cores claro/escuro, `--meal-*`, `--group-*`, raios de 8 e 12, a escala 12/14/16/20/24/32/56. A web pode continuar com o CSS; um teste no `core` garante que os valores batem com os do `globals.css`.
- **Tema:** `useColorScheme` escolhe o conjunto; nada de cores escritas à mão nos ecrãs.
- **Letra:** Geist com `@expo-google-fonts/geist` (ou os ficheiros da Vercel em `assets/fonts`), com `fontVariant: ['tabular-nums']` nos números.
- **Componentes próprios** (equivalentes aos da web, em `apps/mobile/src/components`): `ProteinNumber`, `ProgressRing` e `DayRing` (`react-native-svg`), `MealRow`, `MealSheet`, `PortionStepper`, `FoodRow`, `SuggestionChip`, `RecipeCard`, `FilterChips`, `UiIcon` (ícones Lucide via `lucide-react-native`).
- **Movimento:** `react-native-reanimated`. O anel enche em 250 ms com a curva `--ease-out`; com `reduce motion` (`useReducedMotion`), aparece logo no sítio. Toques no stepper com `expo-haptics` leve (desligável com o sistema).
- **Tom e regras:** iguais à web: nunca vermelho nem "falhaste" ligados à nutrição; `--danger` só para erros técnicos.

### 6.4 Sessão e pedidos

- `authClient` (`better-auth/react` + `expoClient`) guarda o cookie no `expo-secure-store` e acrescenta-o aos pedidos do Better Auth.
- O cliente da API (`core/src/api`) recebe uma função `fetch` e uma função que dá os cabeçalhos: na app, o cookie do `authClient.getCookie()`, o `X-App-Version` e o `Accept-Language`. Cada resposta passa pelo schema Zod da rota; uma resposta que não valida conta como erro técnico (com `errorName`, sem corpo).
- 401 em qualquer rota → limpa a sessão e volta a `entrar`.
- Base da API por ambiente: `https://staging.protein-plate.app` no development e no preview, `https://protein-plate.app` na produção (`app.config.ts`, a partir de `APP_ENV`).

### 6.5 Dados e cache

- **TanStack Query** para todas as leituras: `me`, `day`, `days`, `recipes`, `recipe`, `quota`, `foods`.
- **O dia:** o estado do ecrã é local (como na web); a fila de gravação do `core` envia `PUT /api/v1/day` e trata o 409. Depois de gravar, atualiza o cache do `day` com a `revision` nova.
- **Sem rede (D4):** `@tanstack/react-query-persist-client` com o AsyncStorage persiste só `day`, `days`, `recipes` (listas), `recipe` e `foods`. **Nunca o `me`** (pode ter peso e alergias). Sem rede, o Hoje mostra o último dia guardado em só leitura, com a mensagem "Sem ligação. Estás a ver o teu dia guardado." e os controlos de edição desativados. `expo-network` diz quando há rede.
- Ao sair da conta: limpar o cache persistido e o `secure-store`.

### 6.6 Idiomas

- `use-intl` (o núcleo do `next-intl`) com os mesmos `pt.json` e `en.json` do `core`. O idioma vem do `expo-localization`, com escolha manual no Perfil (guardada no aparelho; a coluna `profiles.locale` já existe, se for preciso guardá-la na conta).
- As mensagens usam ICU com plurais e `select` (14 ocorrências). O Hermes pode não ter `Intl.PluralRules` completo: confirmar no esqueleto e, se faltar, acrescentar `@formatjs/intl-pluralrules` só para `pt` e `en`.
- Namespaces só da web (`landing`, `seo`, `meta`, `footer`) não entram no pacote da app (um script gera o subconjunto, ou fica tudo: são 34 KB por idioma).

### 6.7 Acessibilidade

- VoiceOver e TalkBack em tudo: `accessibilityRole`, `accessibilityLabel` com a unidade ("36 gramas de 53"), `accessibilityState` nos separadores e chips.
- O `DayRing` é um `progressbar` com `accessibilityValue` e o "Faltam X g" anunciado (`AccessibilityInfo.announceForAccessibility`) quando muda, como o `aria-live` da web.
- Alvos de 44 × 44 pt no mínimo; o stepper com `accessibilityActions` (`increment`, `decrement`).
- Texto dinâmico do sistema até 200% sem cortar números (testar com o maior tamanho).
- Contraste: os tokens já passam 4,5:1 (vêm da web).

### 6.8 Testes

| Nível | Ferramenta | O quê |
| --- | --- | --- |
| Domínio e contratos | Vitest (no `core`) | Como hoje, 100% de cobertura; mais a fila de gravação do dia e o cliente da API (com `fetch` falso) |
| Rotas `/api/v1` | Vitest na D1 local (`tests/integration`) | Dois utilizadores por rota, 401 sem sessão, 409 de revisão, consentimento por token |
| Componentes da app | Jest (`jest-expo`) + `@testing-library/react-native` | Anel, stepper, agenda, folha de adicionar, estados de erro e de sem rede |
| Fluxos | Maestro (contra o staging, conta demo) | Demo → Hoje → adicionar alimento → meta atingida; gerar uma receita; marcar "Comi isto hoje" |
| Acessibilidade | Revisão manual com VoiceOver e TalkBack em cada fase; o Maestro verifica os labels principais | — |

### 6.9 Builds e lançamentos (EAS)

- **Perfis** (`eas.json`): `development` (development client, staging), `preview` (interno, staging), `production` (lojas, produção).
- **Identidade:** `app.proteinplate` (produção) e `app.proteinplate.staging` (development e preview), para as duas instalarem lado a lado.
- **Atualizações OTA:** `expo-updates` com `runtimeVersion` pela política `fingerprint`. Só JavaScript e assets; qualquer mudança nativa obriga a um build novo. Usar OTA para correções, não para funcionalidades que dependam de rotas novas sem as verificar no `minAppVersion`.
- **Segredos:** nenhum segredo do servidor na app. Os ids dos clientes OAuth não são segredos (ficam no `app.config.ts`).
- **CI** (GitHub Actions, workflow novo `mobile.yml`, só quando `apps/mobile` ou `packages/core` mudam): lint, typecheck, Jest. Builds EAS manuais (`workflow_dispatch`) ou por tag `mobile-v*`.

## 7. Fases

Cada fase é um ou mais PRs pequenos, com `lint`, `typecheck`, `test` verdes, e a especificação atualizada no mesmo PR quando uma decisão muda.

| Fase | Entrega | Critério de pronto | Tamanho |
| --- | --- | --- | --- |
| **0. Decisões** | ADRs 0009 (login da app), 0010 (monorepo e `core`), 0011 (versões da app e do catálogo); spec e `PRODUCT.md` atualizados (secção 5.5) | ADRs aceites por ti | S |
| **1. Spike de login** | Num branch descartável: Expo mínimo + `@better-auth/expo` + login Apple e Google contra o staging, e a demo | Sessão criada a partir da app nas duas plataformas; respostas às perguntas de 5.3 (passos 4, 6, 8) | M |
| **2. Monorepo** | npm workspaces, `packages/core` com domínio, contratos, catálogo, mensagens, tokens; web a importar do `core` | Tudo verde, Lighthouse igual, deploy de staging sem diferenças | M |
| **3. API** | Rotas da secção 5.1 em 3 PRs: (a) `me`, consentimento, preferências; (b) dia, semana, receitas no dia; (c) receitas, livro, quota, exportar, catálogo, demo. `X-App-Version` e métricas | Testes de integração com dois utilizadores por rota; contratos no `core` | L |
| **4. Login de produção** | O que o spike provou, feito a sério no servidor (5.3); `.well-known` dos links; manifest e ícones da web | Login da app em staging; a web continua igual (e2e verdes) | M |
| **5. Esqueleto da app** | Expo SDK 58, Router, tema, letra, `use-intl`, QueryClient, cliente da API, guardas de sessão e de formulário, EAS `development` | Entrar → ecrã vazio do Hoje, nas duas plataformas, contra o staging | M |
| **6. Formulário e Hoje** | Boas-vindas, Hoje (agenda, folha, stepper, adicionar, fechar a meta, dia exemplo, calorias), a tua semana | Critério do MVP em menos de 2 minutos; conflito de revisão mostrado como na web | L |
| **7. Explorar** | Catálogo, detalhe, "Adicionar ao meu dia" | "Snack sem preparação com mais proteína" em 2 toques | M |
| **8. Receitas** | Nova receita, o dia todo com o job, receita, livro, favoritas, pôr no dia, partilhar, links | Dia todo gerado e posto no Hoje; link da web abre a app | L |
| **9. Perfil e qualidade** | Preferências, exportar, sair, apagar conta (com novo login), legal, demo; sem rede (só leitura); acessibilidade e tamanhos de letra; Maestro | Revisão com VoiceOver e TalkBack sem bloqueios; fluxos Maestro verdes | M |
| **10. Lojas** | Fichas (PT e EN), capturas, política de privacidade, "App Privacy" e "Data safety", classificação etária, conta demo para a revisão; TestFlight e teste interno da Play | Aprovada nas duas lojas | M |

Ordem: 0 e 1 primeiro (o spike pode mudar o ADR do login). 2 e 3 podem ir em paralelo depois do 2 começar. A app só começa (5) quando o login de produção (4) estiver em staging.

## 8. Lojas e contas

| O quê | Notas |
| --- | --- |
| Apple Developer Program | Pago, anual (confirmar o preço atual). Já é preciso para o login web da Apple; ver se a conta atual é a mesma |
| Google Play Console | Pagamento único (confirmar o preço). Contas pessoais novas têm de fazer um teste fechado com testadores durante algum tempo antes de publicar: contar com isso no calendário |
| Expo (EAS) | Conta gratuita chega para começar (número limitado de builds por mês na fila gratuita) |
| Privacidade | Dados recolhidos: nome e email (conta), peso e alergias (opcionais, saúde, ligados à conta, só com consentimento), receitas e dia (conteúdo da app). Sem rastreio, sem anúncios, sem analytics de terceiros |
| Regras da Apple que já estão cumpridas | Login com a Apple ao lado da Google; apagar a conta dentro da app; conta demo para a revisão |
| Aviso de saúde | O mesmo da web, no formulário e nas receitas ("Informação geral, não substitui um nutricionista ou médico…") |
| Idade | Conta a partir dos 16 anos (como na web); classificação etária da loja de acordo |

## 9. Riscos

| Risco | Probabilidade | Mitigação |
| --- | --- | --- |
| O `@better-auth/expo` não cobre o login com `idToken` + consentimento + demo como precisamos | Média | Spike na fase 1 antes de qualquer outra coisa; o `bearer` (ADR 0007) fica como plano B |
| `Intl.PluralRules` incompleto no Hermes | Média | Verificar no esqueleto; polyfill só para `pt` e `en` |
| Monorepo parte o build do OpenNext ou do Wrangler | Média | Fase 2 sozinha, com deploy de staging e comparação do tamanho do Worker antes e depois |
| Apps antigas a chamar rotas que mudaram | Baixa no início | `/api/v2` para mudanças incompatíveis, `X-App-Version` contado, `minAppVersion` |
| Catálogo desatualizado numa app antiga | Média | `GET /api/v1/foods` com `ETag` ao abrir; `unknown_food` força a atualização |
| Revisão da Apple recusa por "app que é só um site" | Baixa | A app é nativa (não um WebView), usa login nativo, folhas e hápticos |
| Tempo do teste fechado na Play Store | Alta para contas pessoais novas | Começar o teste fechado logo na fase 6, com amigos como testadores |
| Quotas de IA com mais tráfego | Baixa | As quotas são por conta e o limite global já existe (`AI_DAILY_LIMIT`) |

## 10. Para começar em casa

1. `git fetch && git checkout main && git pull`, e ler este documento e a [auditoria](auditoria-app-mobile.md).
2. Decidir D1 a D4 (secção 1). Se mudares alguma, diz-me e atualizo as secções indicadas.
3. Escrever os ADRs da fase 0 (posso fazê-los).
4. Contas: confirmar a Apple Developer (a mesma do login web), criar a Google Play Console e a conta Expo (`npx eas-cli login`).
5. No Google Cloud, criar os clientes OAuth iOS e Android (o Android precisa do SHA-1, que o EAS mostra depois do primeiro build: pode ficar para a fase 1).
6. Fase 1 (spike): num branch `spike/login-app`, `npx create-expo-app@latest apps/mobile`, development build no simulador iOS e num Android, login contra o staging. O resultado decide o ADR 0009.

Pedido para a próxima sessão: "lê `docs/plano-app-mobile.md` e começa pela fase 0".
