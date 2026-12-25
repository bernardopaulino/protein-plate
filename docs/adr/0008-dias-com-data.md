# 0008. Dias com data: "Comi isto hoje", opcional

**Estado:** substituído pelo [0009](0009-um-so-ecra-refeicoes.md) (25/12/2026). Tinha sido aceite a 18/12/2026, opção 3 (migração 0010).

## Contexto

Hoje cada pessoa tem um só dia, "o meu dia" (`day_plans` + `plan_items` + `meal_recipes`): um modelo de dia que se ajusta e se repete, sem data. Combina com a promessa "sem dieta, sem contar calorias", mas não deixa responder a "o que comi na terça?" nem mostrar uma semana. A app móvel vai querer as duas coisas.

A parte técnica é simples. A decisão difícil é de produto: um histórico de dias é, na prática, um diário alimentar, e um diário puxa para o registo e para a culpa que a app evita de propósito (regra 7).

## Opções

1. **Ficar como está:** um dia-modelo, sem histórico. Zero risco para o tom; nada para a app mostrar ao longo do tempo.
2. **Dia-modelo e dias com data copiados dele:** cada data começa como cópia do modelo e só se guarda se a pessoa a mudar. Dá histórico e semana, mas obriga a decidir o que acontece quando o modelo muda (as datas passadas ficam como estavam).
3. **Dia-modelo e "comi isto hoje" opcional:** o fluxo principal não muda. Um botão marca o dia de hoje como feito, guardando uma fotografia do modelo (alimentos, porções, proteína). Histórico leve, sem diário refeição a refeição.

## Plano técnico (para as opções 2 e 3; as duas usam o mesmo esquema)

- Migração nova (0010), compatível com a versão anterior: `day_logs(user_id, date, protein_g, target_g, items_json, created_at)`, PK `(user_id, date)`, FK cascade. A coluna `date` é a data local da pessoa (`AAAA-MM-DD`): vem do browser, validada com Zod, e o servidor só aceita datas a um dia, no máximo, da sua data UTC (qualquer fuso). Os itens guardam-se como fotografia: não mudam quando o catálogo muda, e a proteína já vai calculada pela app (regra 1).
- `day_plans` fica como está (é o modelo), por isso nada do que existe muda de forma.
- Retenção: até a pessoa apagar a conta (cascade). O backoffice só conta dias registados, sem conteúdo por pessoa.
- API: `GET/PUT /api/v1/days/<date>` quando a app existir. No browser, uma Server Action.

## Decisão

A opção 3. É a única que dá histórico sem mudar o fluxo principal nem transformar a app num diário: o dia-modelo continua a ser o centro, e marcar é um toque opcional. No "Hoje", "A tua semana" mostra os últimos 7 dias. Os marcados mostram a proteína do dia. Os outros ficam só vazios ("·"), sem cor, sem contagem de falhas e sem sequências a manter.

Pormenores:

- O servidor fotografa o dia **guardado** e recusa (`stale`) se a revisão já não for a que o ecrã mostra. O botão só fica ativo quando tudo está guardado.
- "Atualizar" volta a fotografar o dia de agora e "Tirar a marca" apaga a linha. As duas só funcionam perto de hoje.
- A data local vem do browser, porque o servidor não sabe o fuso. A página lê as datas de ontem a amanhã em UTC, e mais os 6 dias anteriores, para cobrir qualquer fuso.
- A API para a app (`/api/v1/days/<date>`) fica para quando houver app (ADR 0007).
