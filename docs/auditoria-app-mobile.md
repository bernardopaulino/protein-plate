# Auditoria para a app mobile

19/12/2026. Ponto de partida para planear a app (Expo / React Native, como prevê a especificação para a v2), sobre o mesmo backend. Estado auditado: `main` em b6290b3, igual ao que está em staging e em produção.

> **Fotografia de 19/12/2026.** A 25/12/2026 a app passou a ter um só ecrã, "Refeições" ([ADR 0009](adr/0009-um-so-ecra-refeicoes.md)), e o [plano](plano-app-mobile.md) foi revisto: onde os dois discordarem, vale o plano. O que mudou desde então:
>
> - A semana, os dias marcados e as favoritas saíram do produto; o "Hoje", o livro de receitas e o dia todo juntaram-se nas Refeições. As rotas da secção "API" são agora menos (secção 5.1 do plano).
> - A UI da web usa Base UI, não shadcn/Radix nem vaul. São 460 mensagens, não 567.
> - "A revogação da Apple já está feita" só é verdade para o login da web: uma conta criada na app não tem token para revogar (secção 5.3 do plano).
> - Dos achados laterais, continuam por fazer as cores do `manifest.ts` e os ícones em PNG. O `PRODUCT.md` já está certo, e "registo diário" está outra vez bem em "Fora do MVP".

## Resumo

O backend está mais perto de servir uma app do que o frontend. O domínio é portável quase sem mudanças e os serviços do servidor já estão separados das Server Actions. Faltam três coisas antes de escrever o primeiro ecrã:

1. **Login nativo.** Hoje o servidor recusa de propósito o login com `idToken` e a criação de conta depende de um cookie de consentimento. As duas coisas têm de mudar para a app.
2. **Uma API de leitura e escrita.** Só as receitas têm rotas. O dia, as preferências, a semana, o livro de receitas e a conta passam por Server Actions e Server Components, que uma app não pode chamar. São cerca de 15 rotas novas, finas, sobre serviços que já existem.
3. **Um pacote partilhado.** O `src/domain` (com os contratos Zod e o catálogo gerado) tem de sair para um pacote que a web e a app importam. Sem isso, as regras da proteína ficam copiadas em dois sítios e deixam de ser uma só fonte de verdade.

A UI não se aproveita: shadcn/Radix, vaul, `motion`, o Tailwind e o prato 3D são da web. O que passa para a app são os tokens e as regras do `DESIGN.md`, as mensagens (`pt.json`, `en.json`) e todo o comportamento.

## O que já está pronto

| Área | Estado | Porquê ajuda |
| --- | --- | --- |
| Domínio (`src/domain`) | Funções puras, 100% testadas. Só importam `zod` e `@/content/foods.generated` | Corre em Hermes sem alterações. A meta, o dia exemplo, as sugestões, as calorias e a conversão receita → dia ficam iguais nos dois clientes |
| Contratos (`src/domain/contracts`) | Schemas Zod de pedidos e respostas, partilhados entre servidor e browser | A app valida as respostas com os mesmos schemas |
| Serviços (`src/server/services`) | As Server Actions são invólucros de 10 a 20 linhas sobre `loadDayState`, `saveDayItems`, `logDay`, `savePreferences`, `listSavedRecipes`, etc. | Cada rota nova é um invólucro igual, com a mesma validação e a mesma verificação de dono |
| Concorrência do dia | `revision` com trigger na D1 e resposta de conflito com o dia mais recente | É o que uma app com vários dispositivos (e sem rede às vezes) precisa. O comportamento já existe |
| Receitas | `/api/v1/recipes`, `/api/v1/recipes/day` (job 202 + polling) | Contrato versionado, como decidido no ADR 0007 |
| Quotas e rate limiting | Chaves por id da conta (HMAC diário), não por cookie | Funcionam iguais para pedidos vindos da app |
| Privacidade | Sessões sem IP nem user agent, peso e alergias só com consentimento, exportar e apagar conta | Cobre o que a App Store e a Play Store pedem: apagar a conta dentro da app e o formulário de dados recolhidos |
| Apple | App ID já criado para o login web | O login nativo da Apple usa o mesmo App ID |
| Mensagens | 567 chaves em ICU, PT e EN | O `use-intl` (o núcleo do `next-intl`, sem Next) lê os mesmos ficheiros. A confirmar num protótipo |

## Bloqueios

### 1. Login

O que existe hoje e porque não serve para a app:

- `src/server/auth/auth.ts` recusa qualquer `POST /sign-in/social` com `idToken` ("Redirect sign-in only"). O login nativo da Apple e da Google devolve exatamente um `idToken`.
- Criar conta exige o cookie `pp_consent`, posto por `acceptTermsAction` (Server Action) 10 minutos antes.
- A allowlist (`src/server/auth/config.ts`) só abre os endpoints do fluxo por redirect.
- Os POST do Better Auth verificam a `Origin`. Os pedidos de uma app nativa não a mandam.
- Apagar a conta exige uma sessão com menos de 5 minutos (`FRESH_SESSION_SECONDS`), o que na app obriga a voltar a entrar antes de apagar.

Caminhos possíveis:

| Opção | Como | A favor | Contra |
| --- | --- | --- | --- |
| **A. `@better-auth/expo`** (recomendada) | Plugin oficial (1.7.31, a par do `better-auth` 1.7.x). Guarda o cookie de sessão no `expo-secure-store` e manda-o num cabeçalho. Usa o esquema da app (`proteinplate://`) como origem de confiança | A sessão continua a ser o mesmo cookie: o `cookieCache` (ADR 0003), o `getSession` e as quotas não mudam | Muda a decisão do ADR 0007 (que previa o plugin `bearer`): é preciso um ADR novo |
| B. Plugin `bearer` | O token de sessão vai em `Authorization` | Era o previsto no ADR 0007 | Fica fora do `cookieCache` (mais idas à D1). A app guarda o token sozinha |

Nas duas opções:

- O login nativo troca o `idToken` por uma sessão. A recusa do `idToken` passa a valer só para pedidos que não venham da app.
- A Apple nativa tem como audiência o bundle id: configura-se `appBundleIdentifier` no provider `apple`.
- A Google nativa precisa de clientes OAuth para iOS e Android. Se o `idToken` for pedido com o cliente web como `webClientId`, a audiência continua a ser a mesma.
- O consentimento dos termos precisa de outro transporte. Por exemplo, um `POST /api/v1/consent` que devolve um token curto e assinado, que a app envia no pedido de criação de conta. Não pode ser só uma caixa no cliente: tem de continuar a ser provado no servidor.
- Apagar a conta: o ecrã pede o login nativo outra vez e chama `/delete-user` logo a seguir. A revogação da Apple já está feita.

### 2. API

Hoje, o que uma página da web lê vem de Server Components (`requireProfile` + serviços), e o que muda vem de Server Actions. A app precisa de rotas para as duas coisas, já em `/api/v1`:

| Ecrã ou ação | Hoje | Rota nova | Serviço que já existe |
| --- | --- | --- | --- |
| Estado da conta | `requireProfile` nas páginas | `GET /api/v1/me` (perfil, `onboarded`, `showKcal`, se é demo) | `loadProfile`, `toClientProfile` |
| Termos e boas-vindas | `acceptTermsAction`, `welcomeAction` | `POST /api/v1/consent` | `recordConsent` |
| Preferências e formulário | `savePreferencesAction` | `PUT /api/v1/me/preferences` | `savePreferences` |
| Calorias | `setShowKcalAction` | `PATCH /api/v1/me` | `setShowKcal` |
| Hoje: ler | `o-meu-dia/page.tsx` | `GET /api/v1/day` (itens, `revision`, receitas das refeições) | `loadDayState`, `loadMealRecipes` |
| Hoje: gravar | `saveDayAction` | `PUT /api/v1/day` (409 com o dia mais recente quando a revisão é antiga) | `saveDayItems` |
| Adicionar alimento | `addToDayAction` | `POST /api/v1/day/items` | `addDayItem` |
| Receita no dia | `applyRecipeToDayAction`, `applyRecipeDayAction` | `POST /api/v1/day/recipes` | `applyRecipeToDay`, `applyRecipesToDay` |
| A tua semana | `logDayAction`, `unlogDayAction`, `loadWeekLogs` | `GET /api/v1/days?from=&to=`, `PUT` e `DELETE /api/v1/days/<date>` (como no ADR 0008) | `logDay`, `unlogDay`, `loadWeekLogs` |
| Receita | Só a página HTML `/receitas/[id]` | `GET /api/v1/recipes/<id>` (JSON) | `getRecipe` |
| Livro de receitas | `receitas/page.tsx` | `GET /api/v1/recipes?list=saved\|recent` | `listSavedRecipes`, `listRecentRecipes` |
| Guardar e favorita | `setRecipeSavedAction`, `setRecipeFavoriteAction`, `recipeStateAction` | `PUT` e `DELETE /api/v1/recipes/<id>/saved` e `/favorite` | `setRecipeSaved`, `setRecipeFavorite`, `recipeStateFor` |
| Quota do dia | `receitas/dia/page.tsx` | `GET /api/v1/quota` | `recipeQuota` |
| Exportar | `exportDataAction` | `GET /api/v1/export` | `exportUserData` |
| Catálogo | Módulo gerado no build | `GET /api/v1/foods` com `FOOD_DATA_VERSION` e `ETag` | `foods.generated.ts` |

Ficam como estão: `POST /api/v1/recipes`, o dia completo e o seu job, e apagar a conta (`/api/auth/delete-user`).

As regras das rotas novas são as de sempre: id só da sessão, Zod à entrada, verificação de dono, testes de integração com dois utilizadores por rota (`tests/integration`) e `countRequestOps` para o backoffice.

### 3. Versões do catálogo e da app

Uma app instalada fica semanas com a versão antiga, e isso traz dois problemas novos:

- **Catálogo.** A app traz o catálogo no pacote (135 KB, `FOOD_DATA_VERSION` 3). Quando o catálogo muda, o servidor recusa alimentos que já não existem (`unknown_food`), e a app antiga mostra nomes ou porções desatualizados. Proposta: a app compara a sua `FOOD_DATA_VERSION` com a de `GET /api/v1/foods` ao abrir e descarrega o catálogo novo quando forem diferentes.
- **Retirar a v1.** O ADR 0007 diz que a v1 só sai "quando os contadores mostrarem que já ninguém a usa", mas hoje nada conta pedidos por versão da app. Proposta: um cabeçalho `X-App-Version` enviado pela app e um contador por versão maior (sem identificar ninguém).

### 4. Pacote partilhado

O domínio vive em `src/domain` e importa `@/content/foods.generated`. Para a app o usar sem copiar:

- npm workspaces no mesmo repositório: `packages/core` (o domínio, os contratos e o catálogo gerado), `apps/web` (o Next atual) e `apps/mobile` (Expo).
- As regras de camadas do ESLint, o `knip`, a cobertura de 100% do domínio e o CI mudam de caminho. O `docs/arquitetura.md` tem de ser atualizado na mesma altura.
- É a mudança mais invasiva da lista. Convém fazê-la sozinha, num PR sem mais nada, com os testes todos verdes antes e depois.

## Decisões de produto a tomar

- **Lojas.** A Apple exige uma conta de teste para rever apps com login obrigatório. O modo demo (ADR 0004) resolve isso se existir também na app.
- **Notificações.** Estão fora do MVP, e um lembrete do tipo "ainda não chegaste à meta" vai contra a regra de zero culpa. Se houver notificações, que sejam do lado útil ("O teu dia de receitas está pronto" quando o job acaba), não de cobrança.
- **Sem rede.** Hoje o dia vive só na D1, sem cópia local (decisão de 3/11/2026, por causa de um problema com a cópia no browser). No telemóvel (no supermercado, por exemplo) a falta de rede é comum. Uma cópia só de leitura do último dia guardado é segura, porque a `revision` já resolve os conflitos ao voltar a gravar. Editar sem rede é outra conversa.
- **O prato 3D.** Já só existe na página inicial em desktop. Recomendo deixá-lo de fora da app: o anel do dia diz o mesmo, e o `three` pesaria no pacote.
- **App nativa ou PWA melhor.** A PWA atual é fraca: o ícone só existe em SVG (o iOS não aceita SVG como ícone de ecrã inicial) e não há service worker. Uma PWA a sério sairia mais barata, mas para o portefólio uma app Expo mostra mais. Como a especificação já prevê o Expo, isto fica só como nota.

## Achados laterais (web)

- `src/app/manifest.ts` ainda usa as cores de antes do redesign (`#fbf8f3`, `#2f6b3a`), não as de agora (`#F7F7F5`, `#1F6B45`).
- O `apple-touch-icon` aponta para `/icon.svg`, que o iOS ignora. Faltam PNG de 180 px (Apple) e de 192 e 512 px (manifest).
- A especificação ainda põe "registo diário e histórico" e "app mobile" em "Fora do MVP", mas o "Comi isto hoje" (ADR 0008) já está feito.
- O `PRODUCT.md` fala de um formulário de boas-vindas com 6 passos. Desde 18/12/2026 tem 3 (os 6 são os das preferências).
- O CLAUDE.md pede `graphify query` antes de explorar o código, mas não há `graphify-out/` no repositório nem o comando instalado.

## Plano proposto

| Fase | O quê | Resultado |
| --- | --- | --- |
| 0 | ADR do login da app (A ou B), ADR do pacote partilhado, ADR das versões do catálogo | Decisões escritas antes de mexer no código |
| 1 | Monorepo: `packages/core` com o domínio, os contratos e o catálogo; a web passa a importar dele | Mesmos testes verdes, nenhuma mudança visível |
| 2 | API `/api/v1` da tabela acima, com testes de integração e contadores | A web continua nas Server Actions; as duas chamam os mesmos serviços |
| 3 | Login nativo (Apple e Google), consentimento por token, `X-App-Version` | Testado em staging com um build de desenvolvimento |
| 4 | App Expo: entrar, formulário de boas-vindas, Hoje, adicionar alimento, a tua semana | O critério do MVP ("um dia que chega à meta em menos de 2 minutos") cumprido na app |
| 5 | Receitas (uma, o dia todo, livro), conta (preferências, exportar, apagar), modo demo | Pronta para TestFlight e para o teste interno da Play Store |
| 6 | Lojas: fichas, dados recolhidos, privacidade, revisão | Publicada |

## Perguntas

1. Login: plugin Expo (A, recomendado) ou `bearer` (B, como está no ADR 0007)?
2. Monorepo neste repositório (recomendado) ou um repositório só para a app?
3. iOS e Android desde o início, ou um primeiro? Para o portefólio, o iOS com TestFlight mostra-se mais facilmente; para publicar, a Play Store é mais rápida e mais barata.
4. Sem rede: só leitura do último dia guardado, ou nada na primeira versão?
