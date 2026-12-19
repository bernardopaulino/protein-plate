# 0005. A IA do dia completo corre depois da resposta

**Estado:** aceite (18/12/2026).

## Contexto

"Gerar o meu dia" pedia uma receita ao modelo para cada refeição sem cache nem biblioteca, todas em paralelo, dentro de um só pedido HTTP com um prazo de 14 s. O ecrã ficava parado até à última, uma ligação que caísse perdia a resposta (as receitas ficavam guardadas, mas o ecrã não as via) e o pedido mais lento decidia o tempo de todos.

## Decisão

Dividir em duas partes:

1. **Rápida, no pedido** (`planRecipeDay`, só D1): rate limiting, cache, biblioteca e a reserva atómica da quota. As recusas do pedido inteiro (429, 503) continuam a ser imediatas.
2. **Lenta, depois da resposta** (`runPendingMeals` com `after()`, que no Worker é o `waitUntil`): as chamadas ao modelo. Cada refeição escreve a sua linha em `recipe_job_meals` assim que acaba.

O pedido responde 202 com um `jobId`. A página `/receitas/dia/ver?job=…` mostra cada receita quando fica pronta: o browser pergunta o estado a cada 1,5 s e o servidor volta a desenhar a página. Uma linha por refeição, e não um JSON partilhado, para que refeições a acabar ao mesmo tempo nunca se sobreponham. Uma refeição pendente há mais de 60 s conta como falhada.

Uma receita sozinha continua dentro do pedido. É uma chamada só, a cache e a biblioteca respondem logo, e a resposta tem de chegar inteira antes de a app validar o resultado e calcular a proteína. Por isso, fazer streaming do texto mostraria uma receita ainda por validar.

## Alternativas

- **Cloudflare Queues:** repetições automáticas e nenhuma dependência do isolate que respondeu. Fica de fora por agora: mais uma peça para um trabalho que dura segundos e já tem a sua própria nova tentativa dentro do pipeline.
- **Durable Object por job:** estado e WebSocket no mesmo sítio, sem polling. É mais elegante, mas obriga a exportar a classe do Worker do OpenNext e a mudar o deploy, e o ganho sobre o polling a 1,5 s é pequeno.
- **Streaming da resposta (NDJSON ou SSE):** progressivo e sem tabela nova, mas a IA continua dentro do pedido e uma ligação que caia perde o estado.

## Consequências

- O primeiro ecrã chega em cerca de 1 s, e as receitas aparecem à medida que ficam prontas. Recarregar ou partilhar o link não perde nada.
- `after()` depende do isolate: se morrer a meio, as refeições pendentes passam a falhadas ao fim de 60 s e a quota dessas fica gasta (o caso raro; no máximo uma receita por refeição).
- O polling custa uma leitura na D1 a cada 1,5 s enquanto houver refeições pendentes (normalmente poucos segundos).

## Rever quando

As falhas por isolate morto aparecerem nos contadores, ou o dia passar a gerar mais coisas (lista de compras, imagens). Aí, Queues com repetições.
