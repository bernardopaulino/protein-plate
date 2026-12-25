# Plano da app mobile (React Native + Expo)

Escrito a 19/12/2026 e **revisto a 25/12/2026** para o ecrã único "Refeições" ([ADR 0009](adr/0009-um-so-ecra-refeicoes.md)). Parte da [auditoria](auditoria-app-mobile.md) e segue a [especificação](especificacao.md), que continua a ser a fonte de verdade das regras. As versões citadas são as de 25/12/2026: confirma-as antes de instalar (`npx expo install` escolhe as compatíveis com o SDK).

**O que mudou nesta revisão**

- Um ecrã principal em vez de três separadores: 8 ecrãs em vez de 14, e 17 operações novas na API em vez de 23.
- Saíram do plano, porque já saíram do produto: "Comi isto hoje", a semana, "Para fechar a meta", favoritas, "Nova receita" e "O dia todo" como ecrãs.
- O login foi verificado no código do `@better-auth/expo` 1.7.32. Três dúvidas ficaram respondidas e dois passos estavam errados (secção 5.3).
- Os ADR desta app passam a ser o 0010, o 0011 e o 0012 (o 0009 já existe).

## 1. Decisões

As cinco primeiras esperam a tua confirmação. O plano usa a opção recomendada; se escolheres outra, mudam as secções indicadas.

| # | Decisão | Neste plano | Muda o quê, se for a outra |
| --- | --- | --- | --- |
| D1 | Login da app | `@better-auth/expo` (sessão no `expo-secure-store`, o mesmo cookie da web) | Com `bearer`: secções 5.3 e 6.4 |
| D2 | Onde vive a app | Monorepo neste repositório (npm workspaces) | Com repositório próprio: o `core` passa a ser um pacote publicado (secção 4) |
| D3 | Plataformas | iOS e Android desde o início, com o iOS a guiar o design | Só uma: menos contas e menos testes nas fases 8 e 9 |
| D4 | Sem rede | Só leitura das últimas refeições e das receitas já abertas | Sem nada: sai o cache persistido da secção 6.5 |
| D5 | Catálogo na app | Fora da v1: os alimentos procuram-se em "Adicionar alimento" e cada um tem a sua página. "Todos os alimentos" continua na web | Com catálogo: mais um ecrã e o `catalog-filters` no `core` |

Já decididas:

| # | Decisão | Porquê |
| --- | --- | --- |
| D6 | Navegação em pilha (Expo Router), sem separadores | É a da web desde o ADR 0009: as Refeições são a app, o Perfil é um ícone |
| D7 | `StyleSheet` com os tokens do `core`, sem NativeWind | A versão 4 do NativeWind usa o Tailwind 3 e a web está no 4 |
| D8 | TanStack Query e um cliente da API tipado no `core` (Zod nas respostas) | Cache, repetição e polling já resolvidos |
| D9 | Vitest no `core`, Jest (`jest-expo`) e Testing Library na app, Maestro nos fluxos | — |
| D10 | Sem notificações na v1 | Depois, só úteis ("As tuas receitas estão prontas"), nunca de cobrança |

As regras que nunca se quebram (CLAUDE.md) valem igual na app, com dois acréscimos: a sessão só no `expo-secure-store` (nunca no AsyncStorage), e nenhum dado de saúde no cache persistido (secção 6.5).

## 2. Âmbito da v1

**Entra:**

- **Entrar** com Apple ou Google, e o modo demo (também serve à revisão da App Store).
- **Formulário de boas-vindas**, 3 passos: meta, refeições e treino, restrições.
- **Refeições**, o ecrã da app: a frase com o que as refeições dão juntas; uma linha por refeição, que abre no próprio sítio com os alimentos (stepper de meia porção, adicionar) ou com a receita; "Gerar receita" com "Ajustar"; "Gerar outra" e "Voltar aos alimentos"; "Receitas para o dia todo"; "As tuas receitas"; "Opções" com calorias, preferências e "Começar com outros alimentos".
- **Receita:** proteína, ingredientes, passos, guardar, partilhar (com o link da web), "Usar receita".
- **Alimento:** a página de um alimento, aberta a partir de uma refeição ou de um ingrediente.
- **Perfil:** meta, preferências em lista (5 linhas, cada uma na sua folha), língua, exportar, privacidade, termos, sair, apagar a conta.
- PT e EN, modo claro e escuro, VoiceOver e TalkBack, tamanho de letra do sistema, `reduce motion`.

**Não entra:** catálogo completo (D5), prato 3D, página inicial, notificações, widgets, edição sem rede, Apple Health ou Google Fit, compras dentro da app.

**Critério de sucesso** (o do MVP, agora na app): uma pessoa nova chega, em menos de 2 minutos depois de entrar, a um dia que atinge a meta com os alimentos de que gosta.

## 3. Arquitetura

```text
┌─────────────────────────────┐      ┌─────────────────────────────┐
│ Web (Next.js, atual)        │      │ apps/mobile (Expo)          │
│ Server Components + Actions │      │ Expo Router + TanStack Query│
└──────────────┬──────────────┘      └──────────────┬──────────────┘
               │ importa                            │ importa + HTTPS /api/v1
               ▼                                    ▼
        ┌──────────────────────────────────────────────────┐
        │ packages/core: domínio, contratos Zod, catálogo  │
        │ gerado, tokens de design, mensagens, cliente API │
        └──────────────────────────────────────────────────┘

        Cloudflare Worker (a web e as rotas /api/v1) ── D1 (UE)
```

- O Worker continua a ser um só. As rotas `/api/v1` novas vivem ao lado da web e chamam os mesmos serviços que as Server Actions.
- A web não passa a usar a API: continua com Server Actions. Os dois caminhos chamam as mesmas funções, e os testes de integração cobrem as rotas.
- A proteína do ecrã é a mesma que o servidor calcula, porque o domínio é o mesmo pacote.

## 4. Monorepo

O Next fica na raiz. Acrescentam-se só `apps/mobile` e `packages/core`: mover o Next para `apps/web` mexia em todos os caminhos do CI, do OpenNext e do Wrangler sem ganho para a app.

O que passa para `packages/core/src`:

| Pasta | De onde vem hoje | Notas |
| --- | --- | --- |
| `domain/` | `src/domain`, com `contracts/` | Funções puras; só importa `zod`. Os testes usam o catálogo gerado, que vem junto |
| `content/` | `foods.generated.ts`, `catalog.ts`, `food-images.ts` e o seu ficheiro gerado | `catalog.ts` importa `Locale` de `src/i18n` e `normalizeSearch` de `src/lib/search.ts`: os dois vêm também. O `food-models` fica na web |
| `meals/` | De `src/features/meals`: `recipe-request.ts`, `meal-foods.ts` e a fila de gravação que está dentro de `use-day.ts` | A fila sai do hook: sem React, recebe a função que grava. A web fica com um hook fino por cima |
| `onboarding/` | `draft.ts` e `preferences.ts` de `src/features/onboarding` | Já não têm React |
| `api/` | Novo | Cliente tipado de `/api/v1`, usado só pela app |
| `tokens.ts` | Novo, a partir do `DESIGN.md` | Um teste garante que bate certo com o `globals.css` |
| `messages/` | `src/messages/pt.json` e `en.json` | A web passa a lê-los daqui |

- **React.** O Expo SDK 58 fixa `react` em 19.3.0 e a web está em 19.3.1. O `core` não importa React, por isso as duas versões podem viver lado a lado; se o npm complicar, a web desce para 19.3.0.
- **Imports.** A web importa `@protein-plate/core/...` por workspace, sem build (o Next e o Metro transpilam TypeScript). Um codemod troca `@/domain` e os outros caminhos.
- **ESLint, knip, cobertura.** `packages/core` não importa nada da web, da app nem do React. Os 100% de cobertura do domínio mudam de caminho, não de regra. O `docs/arquitetura.md` atualiza-se no mesmo PR.
- **CI.** O da web corre como hoje; o da app só quando `apps/mobile` ou `packages/core` mudam.

É a mudança mais invasiva do plano: um PR sozinho, sem mais nada, com tudo verde antes e depois.

## 5. Backend

### 5.1 Rotas novas em `/api/v1`

Todas com: id só da sessão, Zod à entrada (`strict`), verificação de dono, `Cache-Control: no-store`, limite de tamanho do corpo, métrica em `ops_counters` e testes de integração na D1 local com dois utilizadores. Os erros têm a forma que já existe, `{ ok: false, code }`, com o estado HTTP certo.

| Rota | Corpo ou parâmetros | Resposta | Serviço que já existe |
| --- | --- | --- | --- |
| `GET /day` | — | Tudo o que o ecrã Refeições mostra, num só pedido (ver abaixo) | `loadDayState`, `loadRecipeBook`, `loadPendingDayJob` |
| `PUT /day` | `saveDayInputSchema` (`items`, `revision`) | 200 com a `revision` nova, ou 409 com as refeições mais recentes | `saveDayItems` |
| `PUT /day/recipes/<refeição>` | `{ recipeId }` | `{ ok }` ("Usar receita") | `putRecipeInMeal` |
| `DELETE /day/recipes?meals=` | uma ou mais refeições | `{ ok }` ("Voltar aos alimentos") | `removeMealRecipes` |
| `GET /recipes/<id>` | — | A receita com os ingredientes (pública, como a página) | `getRecipe` |
| `GET /recipes/<id>/state` | — | `{ saved, meals, inUse, allowed, topUp }` | O corpo de `recipeStateAction`, passado para um serviço |
| `PUT` e `DELETE /recipes/<id>/saved` | — | `{ ok }` | `setRecipeSaved` |
| `GET /me` | — | `{ name, isDemo, showKcal, profile \| null, minAppVersion }` | `loadProfile`, `toClientProfile` |
| `PATCH /me` | `{ showKcal }` | `{ ok }` | `setShowKcal` |
| `PUT /me/preferences` | `preferencesInputSchema` | O perfil novo | `savePreferences` |
| `POST /consent` | `{ version }` | `{ token }` (ver 5.3) | Novo |
| `POST /me/welcome` | `{ token }` | `{ onboarded }` (regista o consentimento da conta nova) | `recordConsent` |
| `POST /me/apple/revoke` | `{ code }` | `{ ok }` (ver 5.3) | Novo, sobre `revokeAppleToken` |
| `POST /demo` | — | A sessão demo (ver 5.3) | `createDemoSession`, com os limites de `startDemoAction` |
| `GET /export` | — | O mesmo JSON de "Exportar" | `exportUserData` |
| `GET /foods` | `If-None-Match` | `{ version, foods }` com `ETag`, ou 304 | `foods.generated.ts` |

**`GET /day`** devolve o que o `refeicoes/page.tsx` já junta hoje:

```ts
{
  profile: { dailyTargetG, meals, preWorkoutMeal, postWorkoutMeal },
  items, revision,
  meals: { almoco: MealRecipe, … },   // a receita de cada refeição que tem uma
  recipes: RecipeCard[],              // "As tuas receitas"
  job: { id, meals } | null           // receitas do dia ainda a ser feitas
}
```

O `profile` vai aqui, e não só no `/me`, para o ecrã se poder mostrar sem rede sem guardar o peso nem as alergias no telemóvel.

**Já existem e chegam como estão:** `POST /recipes` (põe a receita na refeição no servidor), `POST /recipes/day` (aceita `meals`), `GET /recipes/day/<jobId>`, e apagar a conta por `/api/auth/delete-user`.

**Não são precisas:** semana e dias marcados, favoritas, livro e quota (o livro vem no `GET /day`; a quota só interessa quando falta, e aí vem no erro), e "Adicionar a uma refeição" (a app tem as refeições todas na mão e grava com o mesmo `PUT /day`).

Os contratos ficam em `packages/core/src/domain/contracts/`, com as respostas em `zod/mini` (como `recipe-response.ts`). Hoje `RecipeCard`, `MealRecipe` e `StoredRecipe` são só tipos: passam a ter schema.

### 5.2 Versões e compatibilidade

- **`X-App-Version`** (por exemplo `ios/1.0.0`) em todos os pedidos. O Worker conta `api.client.<plataforma>.<major>` em `ops_counters` (nomes fixos, em `OPS_METRICS`). É isto que diz quando a v1 pode sair.
- **Versão mínima:** `minAppVersion` no `GET /me` (uma variável do Worker). Abaixo dela, a app pede para atualizar. Só se usa se uma mudança partir a v1 sem alternativa.
- **Catálogo:** a app traz o catálogo no pacote e, ao abrir, faz `GET /foods` com o `ETag` da versão que tem. Uma receita ou uma refeição podem ter um alimento que a app ainda não conhece: mostra o que vem do servidor e atualiza o catálogo.
- **Mudanças incompatíveis** vão para `/api/v2` (ADR 0007). Acrescentar campos às respostas não é incompatível: os schemas da app ignoram campos a mais.

### 5.3 Login

Verificado a 25/12/2026 no código do `@better-auth/expo` 1.7.32 e do `better-auth` 1.7.29 (o que está instalado). Falta prová-lo em telemóveis, na fase 1.

**Servidor** (`src/server/auth/`):

1. Subir o `better-auth` e o `@better-auth/drizzle-adapter` para a versão do plugin (o plugin 1.7.32 pede `better-auth` ^1.7.32) e juntar o plugin `expo()`, antes do `nextCookies()`.
2. `trustedOrigins` com o esquema da app: `proteinplate://` (e `proteinplate-staging://` no staging). É preciso para sair e apagar a conta: nesses pedidos o plugin manda `expo-origin`, que o servidor passa a tratar como `Origin`.
3. **Apple:** `audience: [Services ID, bundle id]` no provider, para aceitar os `idToken` da app. A web fica igual.
4. **Google:** nada muda, se a app pedir o `idToken` com o cliente web como `webClientId`. O Better Auth compara a audiência com o `clientId`, que é esse.
5. **Recusar `idToken` só a browsers.** O plugin **não** marca a origem nos pedidos com `idToken`, ao contrário do que este plano dizia. A regra passa a ser: com `idToken`, recusa se o pedido trouxer `Origin` ou `Sec-Fetch-Site`, que um browser manda sempre num POST.
6. **Allowlist:** não muda. O `/expo-authorization-proxy` só serve o login por redirect, que a app não usa.
7. **Consentimento:** `POST /consent` devolve um token de 10 minutos, assinado com uma chave derivada do `BETTER_AUTH_SECRET`. O hook de `requestSignUp` aceita o cookie `pp_consent` (web) ou esse token no cabeçalho `x-pp-consent` (app).
8. **Demo:** `POST /demo` faz o mesmo que `startDemoAction` e devolve o cookie assinado em `Set-Cookie`. O cliente do Better Auth guarda qualquer cookie com o prefixo certo, venha de que rota vier, desde que o pedido passe pelo `authClient.$fetch`.
9. **Apagar a conta de quem entrou com a Apple.** O login nativo não dá *refresh token* ao servidor, só um `idToken` e um `authorizationCode`. Uma conta criada na app não teria nada para revogar, e a Apple exige a revogação. Por isso, ao apagar:
   1. a app pede o login da Apple outra vez (faz falta na mesma: a sessão tem de ter menos de 5 minutos);
   2. manda o `authorizationCode` para `POST /me/apple/revoke`;
   3. o servidor troca-o por tokens com o bundle id como `client_id`, confirma que são da mesma conta Apple e revoga-os;
   4. a app chama `deleteUser`.

   O `appleClientSecret` guarda hoje um só segredo em memória: passa a guardar um por `clientId`.

**App:**

```ts
createAuthClient({
  baseURL,
  plugins: [expoClient({ scheme, storagePrefix: "pp", cookiePrefix: "pp", storage: SecureStore })],
});
```

- **`cookiePrefix: "pp"` é obrigatório.** Sem ele, o cliente procura cookies `better-auth.*`, não reconhece os nossos e a sessão nunca fica guardada.
- Apple com `expo-apple-authentication` (nonce gerado na app), Google com `@react-native-google-signin/google-signin`. Só funcionam num *development build*, não no Expo Go.
- O nome da Apple só vem na primeira vez, no telemóvel: a app manda-o em `idToken.user.name`.

**Configuração externa:** bundle ids `app.proteinplate` e `app.proteinplate.staging` com "Sign in with Apple", na mesma equipa Apple do login web (o identificador da pessoa é o mesmo em toda a equipa, por isso a conta é a mesma na web e na app); clientes OAuth iOS e Android na Google Cloud. Variáveis novas no Worker: `APPLE_APP_BUNDLE_ID` e `MIN_APP_VERSION`. Nenhum segredo novo.

### 5.4 Links

`/receitas/<id>` e `/en/receitas/<id>` abrem a app, se estiver instalada: universal links (iOS) e App Links (Android), com `/.well-known/apple-app-site-association` e `/.well-known/assetlinks.json` servidos pelo Worker.

### 5.5 Mudanças na web que vêm junto

- `manifest.ts`: ainda tem as cores antigas (`#fbf8f3`, `#2f6b3a`). Ícones em PNG (180, 192 e 512 px): o iOS ignora o SVG do `apple-touch-icon`.
- Especificação: tirar "app mobile" de "Fora do MVP" e juntar uma secção "App mobile" com a API, o login e as versões. `PRODUCT.md`: plataforma `web, ios, android`.

## 6. A app

### 6.1 Navegação

```text
apps/mobile/app/
  _layout.tsx               tema, letra, idioma, QueryClient, sessão e guardas
  entrar.tsx                Apple, Google, "Ver a app sem conta", termos
  comecar.tsx               os 3 passos do formulário
  index.tsx                 Refeições
  receitas/[id].tsx
  alimentos/[id].tsx
  perfil/index.tsx
  perfil/preferencias.tsx
  legal/[doc].tsx           privacidade e termos
  +not-found.tsx
```

- **Guardas** (`Stack.Protected`): sem sessão → `entrar`; sem formulário → `comecar`. O registo do consentimento corre a seguir ao login, sem ecrã próprio. Uma receita aberta por um link vê-se sem conta, como na web.
- **Folhas inferiores:** adicionar alimento, ajustar a receita, opções e cada preferência. Primeiro a folha nativa do Expo Router (`presentation: "formSheet"`); o `@gorhom/bottom-sheet` só se ela não chegar (não tem versão nova desde maio).
- **Links:** `proteinplate://receitas/<id>` e o link da web abrem `receitas/[id]`, com "Refeições" para voltar.

### 6.2 Ecrãs, da web para a app

| Ecrã | Na web | Notas para a app |
| --- | --- | --- |
| Entrar | `account/sign-in.tsx`, `demo-button.tsx` | O botão da Apple é o componente oficial, como a Apple exige |
| Formulário | `onboarding/onboarding-wizard.tsx`, `fields/` | A lógica (`draft.ts`) vem do `core`. Consentimento do peso e das alergias igual |
| Refeições | `meals/meals-view.tsx`, `meal-section.tsx`, `meal-panels.tsx`, `save-status.tsx` | Cada refeição abre no próprio sítio e por si, para nada saltar debaixo do dedo |
| Adicionar alimento | `meals/add-food-drawer.tsx`, `meal-foods.ts` | 12 sugestões e pesquisa; um toque junta uma porção e a folha fica aberta |
| Ajustar | `meals/recipe-adjust.tsx`, `protein-target.tsx`, `equipment-picker.tsx` | Vale só para aquela refeição, enquanto a app está aberta |
| Opções | `meals/meals-options.tsx` | Calorias, preferências, "Começar com outros alimentos" (com confirmação) |
| As tuas receitas | `meals/recipe-list.tsx` | 6 e "Ver todas", na mesma lista |
| Receita | `recipes/recipe-detail.tsx`, `recipe-hero.tsx` | "Usar receita" fixo em baixo; partilhar com o `Share` nativo |
| Alimento | `catalog/food-detail.tsx`, `add-to-day.tsx` | "Adicionar" muda as refeições na mão e grava com o `PUT /day` |
| Perfil | `account/account-view.tsx`, `delete-account-dialog.tsx` | Exportar abre a folha de partilha do sistema com o JSON |
| Preferências | `onboarding/preferences-view.tsx`, `preferences.ts` | Uma lista de 5 linhas; cada folha grava só a sua parte |

### 6.3 Refeições: o que a web já nos ensinou

- **Um só estado, acima dos ecrãs.** As refeições vivem num sítio único e nunca dentro de um ecrã. Na web, "voltar" mostrava porções antigas porque a página guardada tinha a sua própria cópia.
- **A fila de gravação do `core`:** espera 500 ms, um pedido de cada vez, sempre com as refeições mais recentes e a `revision` em que se baseiam. Num 409, mostra as mais recentes e diz porquê. Grava logo quando a app vai para segundo plano (`AppState`).
- **Gerar uma receita espera pela gravação.** A receita faz-se com os alimentos que o servidor tem. Quando chega, a app pede o `GET /day` outra vez: foi o servidor que a pôs na refeição.
- **Mudar os alimentos de uma refeição tira-lhe a receita**, no servidor. A app faz o mesmo no ecrã com `changedMeals`, do `core`.
- **Receitas para o dia todo:** o job continua no servidor. A app pergunta a cada 1,5 s, para em segundo plano e, ao abrir, retoma pelo `job` do `GET /day`.
- **Nenhum temporizador muda de ecrã depois de o ecrã sair.** Na web, o do fim do formulário puxava a pessoa de volta às refeições.
- **Ligação que cai a meio de uma receita:** ao voltar, a app pede o `GET /day`. Confirmar no staging se o pedido chega ao fim no servidor quando a app o larga.

### 6.4 Sessão e pedidos

- Todos os pedidos, também os de `/api/v1`, passam pelo `authClient.$fetch`. É ele que junta o cookie e que guarda o renovado: a sessão em cache (ADR 0003) dura 5 minutos e o servidor manda a nova em `Set-Cookie`. Com um `fetch` à parte, perdia-se, e cada pedido passava a ler a sessão na D1.
- O cliente da API (`core/src/api`) recebe essa função e não conhece o Better Auth. Acrescenta o `X-App-Version` e valida cada resposta com Zod; uma que não valida conta como erro técnico, sem registar o corpo.
- 401 em qualquer rota → limpa a sessão e volta a `entrar`.
- `https://staging.protein-plate.app` no *development* e no *preview*, `https://protein-plate.app` em produção.

### 6.5 Dados e sem rede

- **TanStack Query** com quatro leituras: `day`, `me`, `recipe` e `foods`.
- **Sem rede (D4):** persistem no AsyncStorage só `day`, `recipe` e `foods`. **Nunca o `me`**, que pode ter o peso e as alergias. As Refeições mostram-se em só leitura, com "Sem ligação. Estás a ver as tuas refeições guardadas."
- Ao sair ou apagar a conta, limpa-se o cache persistido e o `secure-store`.

### 6.6 Design

- **O sistema é o do `DESIGN.md`:** um bloco verde-escuro por ecrã com uma só coisa, o resto em linhas com filetes, sem sombras. Nunca vermelho nem "falhaste" ligados à nutrição.
- **Componentes a fazer:** `ScreenHero`, `MealSection`, `Plate`, `ProteinNumber`, `PortionStepper`, `RecipeRow`, `HeroChoices`, `OptionCard`, `Sheet`, `Button`, `Switch`, `UiIcon` (`lucide-react-native`). O anel e a agenda do plano anterior já não existem.
- **Pratos:** as 48 imagens (200 KB) vêm do site por `expo-image`, com cache em disco. O nome do ficheiro já chega com cada receita.
- **Letra:** Geist, com `tabular-nums` nos números. **Tema:** claro e escuro pelo sistema; nenhuma cor escrita à mão.
- **Movimento:** `react-native-reanimated`, 150 a 250 ms, só para abrir e fechar. Com `reduce motion`, muda logo. Toque leve no stepper com `expo-haptics`.

### 6.7 Idiomas

- `use-intl` (o núcleo do `next-intl`) com os mesmos `pt.json` e `en.json`: 460 mensagens, 28 KB por idioma. O idioma vem do telemóvel e muda-se no Perfil.
- **Hermes:** a web usa plurais ICU (12 mensagens, precisam de `Intl.PluralRules`), `Intl.ListFormat` (nas Refeições) e `Intl.NumberFormat`. A documentação que há sobre o Hermes não é clara nos dois primeiros: testar no esqueleto e, se faltarem, juntar os polyfills do FormatJS só para `pt` e `en`.
- `crypto.randomUUID` (ids provisórios dos alimentos) pode não existir no Hermes: o servidor gera os ids finais, por isso basta um contador ou o `expo-crypto`.

### 6.8 Acessibilidade

- A frase do topo é anunciada quando muda, como o `aria-live` da web. "Guardado" só se ouve; o erro também se vê.
- Cada refeição é um botão com o estado aberto ou fechado, e o nome diz tudo: "Almoço, frango e arroz, 49 gramas".
- O stepper tem `accessibilityActions` (aumentar, diminuir). Quando uma receita chega, o foco vai para "Ver receita", se a pessoa ainda ali estiver.
- Alvos de 44 pt, texto do sistema até 200% sem cortar números, contraste de 4,5:1 (o dos tokens).

### 6.9 Testes

| Nível | Ferramenta | O quê |
| --- | --- | --- |
| Domínio, fila e cliente da API | Vitest (no `core`) | Como hoje, com 100% no domínio; os testes de `use-day` seguem a fila |
| Rotas `/api/v1` | Vitest na D1 local | Dois utilizadores por rota, 401 sem sessão, 409 de revisão, consentimento por token, `idToken` recusado a browsers |
| Componentes | Jest (`jest-expo`) + Testing Library | Refeição com alimentos e com receita, stepper, folhas, erros, sem rede |
| Fluxos | Maestro, conta demo no staging | Demo → mudar uma porção → a frase muda; gerar uma receita, abri-la, voltar aos alimentos; abrir um link de receita |
| Acessibilidade | VoiceOver e TalkBack à mão, em cada fase | — |

No staging a IA é a verdadeira: o fluxo da receita gasta quota da demo e corre à mão, não a cada PR.

### 6.10 Builds e lançamentos (EAS)

- **Perfis:** `development` e `preview` (staging, `app.proteinplate.staging`), `production` (lojas, `app.proteinplate`). As duas apps instalam-se lado a lado.
- **Atualizações OTA** com `expo-updates` e `runtimeVersion` por `fingerprint`, para correções. Uma mudança nativa obriga a um build novo.
- **Segredos:** nenhum na app. Os ids dos clientes OAuth não são segredos.
- **CI:** workflow `mobile.yml` com lint, typecheck e Jest. Builds EAS à mão ou por tag `mobile-v*`.

## 7. Fases

Cada fase é um ou mais PRs pequenos, com `lint`, `typecheck` e `test` verdes, e a especificação atualizada no mesmo PR quando uma decisão muda. Os tamanhos são relativos.

| Fase | Entrega | Critério de pronto | Tamanho |
| --- | --- | --- | --- |
| **0. Decisões** | ADR 0010 (login da app, substitui essa parte do 0007), 0011 (monorepo e `core`), 0012 (versões da app e do catálogo); spec e `PRODUCT.md` | ADRs aceites por ti | S |
| **1. Spike do login** | Num branch descartável: Expo mínimo com login Apple e Google e demo contra o staging, e a revogação da Apple | Nas duas plataformas: sessão criada, guardada ao fechar a app e renovada passados 5 minutos | M |
| **2. Monorepo** | npm workspaces e `packages/core`; a web a importar dele | Tudo verde, Lighthouse e tamanho do Worker iguais, staging sem diferenças | M |
| **3. API** | Dois PRs: (a) refeições e receitas; (b) conta, consentimento, demo, exportar, alimentos, `X-App-Version` | Testes de integração com dois utilizadores por rota | M |
| **4. Login de produção** | O que o spike provou, feito a sério (5.3); `.well-known`; manifest e ícones | Login da app em staging; e2e da web verdes | M |
| **5. Esqueleto** | Router, tema, letra, idioma, sessão, guardas, cliente da API, EAS | Entrar → Refeições vazias, nas duas plataformas | M |
| **6. Formulário e Refeições** | Os 3 passos, as refeições com alimentos, adicionar, opções, página do alimento | O critério do MVP em menos de 2 minutos; conflito de revisão como na web | L |
| **7. Receitas** | Gerar, ajustar, gerar outra, dia todo, as tuas receitas, página da receita, partilhar, links | Dia todo gerado com a app em segundo plano a meio; um link da web abre a app | L |
| **8. Perfil e qualidade** | Preferências, língua, exportar, sair, apagar; sem rede; acessibilidade; Maestro | Revisão com VoiceOver e TalkBack sem bloqueios | M |
| **9. Lojas** | Fichas PT e EN, capturas, privacidade, TestFlight, teste da Play | Aprovada nas duas lojas | M |

A 0 e a 1 vêm primeiro: o spike pode mudar o ADR do login. A 3 pode começar assim que a 2 estiver no `main`. A 5 só começa com a 4 em staging.

## 8. Lojas e contas

| O quê | Notas |
| --- | --- |
| Apple Developer Program | Pago, anual. Já é preciso para o login web da Apple: confirmar que é a mesma conta |
| Google Play Console | Pagamento único. Contas pessoais novas têm de fazer um teste fechado com testadores antes de publicar: contar com isso no calendário |
| Expo (EAS) | A conta gratuita chega para começar |
| Privacidade | Nome e email (conta), peso e alergias (saúde, opcionais, só com consentimento), refeições e receitas (conteúdo). Sem rastreio nem anúncios |
| Regras da Apple | Cumpridas pelo plano: login com a Apple ao lado da Google, apagar a conta dentro da app com revogação (5.3), demo para a revisão |
| Aviso de saúde e idade | O mesmo aviso da web, no formulário e nas receitas; conta a partir dos 16 anos |

## 9. Riscos

| Risco | Probabilidade | Mitigação |
| --- | --- | --- |
| O login nativo falha em algum ponto que o código não mostra (guardar a sessão, renovar, demo) | Baixa, depois da verificação de 25/12 | Fase 1 antes de tudo; o `bearer` (ADR 0007) é o plano B |
| A troca do `authorizationCode` da Apple não corre como previsto | Média | Entra no spike. Sem ela, a Apple pode recusar a app |
| O monorepo parte o build do OpenNext ou do Wrangler, ou traz dois React | Média | Fase 2 sozinha, com deploy de staging e comparação do tamanho do Worker |
| `Intl` incompleto no Hermes | Média | Testar no esqueleto; polyfills só para `pt` e `en` |
| O teste fechado da Play demora | Alta para contas pessoais novas | Começar na fase 6, com amigos |
| Apps antigas com um catálogo ou uma API antigos | Baixa no início | `ETag` do catálogo, `X-App-Version`, `minAppVersion` |
| A Apple recusa por "ser só um site" | Baixa | É nativa: login, folhas, partilha e hápticos do sistema |

## 10. Para começar

1. Confirmar D1 a D5 (secção 1).
2. Fase 0: escrever os ADR 0010 a 0012 e atualizar a especificação.
3. Contas, que dependem de ti: Apple Developer (a mesma do login web), Google Play Console e Expo (`npx eas-cli login`).
4. Google Cloud: clientes OAuth iOS e Android. O Android precisa do SHA-1, que o EAS mostra depois do primeiro build.
5. Fase 1: branch `spike/login-app`, `npx create-expo-app@latest apps/mobile`, *development build* no iPhone ou no simulador e num Android, login contra o staging.

Pedido para a próxima sessão: "lê `docs/plano-app-mobile.md` e começa pela fase 0".
