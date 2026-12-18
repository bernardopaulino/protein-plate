# 0008. Dias com data (proposta, à espera de decisão de produto)

**Estado:** proposto (18/12/2026). Não implementado.

## Contexto

Hoje cada pessoa tem um só dia, "o meu dia" (`day_plans` + `plan_items` + `meal_recipes`): um modelo de dia que se ajusta e se repete, sem data. Combina com a promessa "sem dieta, sem contar calorias", mas não deixa responder a "o que comi na terça?" nem mostrar uma semana. A app móvel vai querer as duas coisas.

A parte técnica é simples. A decisão difícil é de produto: um histórico de dias é, na prática, um diário alimentar, e um diário puxa para o registo e para a culpa que a app evita de propósito (regra 7).

## Opções

1. **Ficar como está:** um dia-modelo, sem histórico. Zero risco para o tom; nada para a app mostrar ao longo do tempo.
2. **Dia-modelo e dias com data copiados dele:** cada data começa como cópia do modelo e só se guarda se a pessoa a mudar. Dá histórico e semana, mas obriga a decidir o que acontece quando o modelo muda (as datas passadas ficam como estavam).
3. **Dia-modelo e "comi isto hoje" opcional:** o fluxo principal não muda. Um botão marca o dia de hoje como feito, guardando uma fotografia do modelo (alimentos, porções, proteína). Histórico leve, sem diário refeição a refeição.

## Plano técnico (para as opções 2 e 3; as duas usam o mesmo esquema)

- Migração nova, compatível com a versão anterior: `day_logs(user_id, date, protein_g, items_json, created_at)`, PK `(user_id, date)`, FK cascade. A coluna `date` é a data local da pessoa (`AAAA-MM-DD`): vem do browser, validada com Zod, e o servidor aceita só hoje ou ontem, para evitar fusos estranhos. Os itens guardam-se como fotografia: não mudam quando o catálogo muda, e a proteína já vai calculada pela app (regra 1).
- `day_plans` fica como está (é o modelo), por isso nada do que existe muda de forma.
- Retenção: até a pessoa apagar a conta (cascade). O backoffice só conta dias registados, sem conteúdo por pessoa.
- API: `GET/PUT /api/v1/days/<date>` quando a app existir. No browser, uma Server Action.

## Pergunta em aberto

Qual das três opções (ou nenhuma)? Até haver resposta, o modelo fica como está.
