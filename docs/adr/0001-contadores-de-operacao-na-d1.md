# 0001. Contadores de operação numa tabela da D1

**Estado:** aceite (4/11/2026), registado a 18/12/2026.

## Contexto

O backoffice precisa de saber se a app está bem: erros do servidor, receitas que falham ou são lentas, o limite global da IA, recusas do login. Com regras fixas: nada de dados pessoais, nenhum serviço de terceiros a receber pedidos dos utilizadores, custo zero no plano gratuito e um backoffice (`admin/`) que lê tudo com SQL.

## Decisão

Uma tabela `ops_counters (day, metric, count)` na mesma D1, com nomes fechados em `src/domain/ops-metrics.ts`. Cada pedido soma em memória e escreve depois da resposta (`waitUntil`), num só batch de upserts. Os contadores que podem vir em rajada sem custo para quem pede (4xx do login, ações recusadas) juntam-se por isolate e escrevem no máximo uma vez por minuto. O cron apaga o que tem mais de 90 dias.

## Alternativas

- **Workers Analytics Engine**: é a ferramenta feita para isto (escrita sem bloquear, sem custo de D1, agregação no servidor). Ficou de fora porque o backoffice teria de a ler pela SQL API com um token de conta guardado como segredo no Worker do backoffice, e as consultas são noutra linguagem e noutro sítio. Para meia dúzia de contadores por dia, isso é mais peças, não menos.
- **Workers Logs / Observability**: bom para investigar um pedido, fraco para "quantas receitas falharam esta semana" sem exportar para outro lado.
- **Sentry ou parecido**: recebe pedidos e pilhas de erro, o que choca com "sem dados pessoais nos logs" e acrescenta um subprocessador à política de privacidade.

## Consequências

- Uma escrita na D1 por pedido que conte alguma coisa (depois da resposta, por isso sem latência para quem pede), e no máximo uma por minuto e por isolate para as rajadas.
- Contas certas o suficiente para decidir, não exatas: um isolate que morre com contadores em memória perde-os (só os que vêm em rajada).
- Tudo numa base: as migrações, os testes de integração e o backoffice usam o mesmo SQL.

## Rever quando

O tráfego passar das centenas de pedidos por minuto (as escritas na D1 começam a contar), ou quando for preciso cortar por dimensões (país, versão, rota) em vez de nomes fixos. Aí, o Analytics Engine passa a valer as peças a mais.
