# 0004. Uma conta demo por visita

**Estado:** aceite (18/12/2026). Substitui o [0002](0002-conta-demo-partilhada.md).

## Contexto

A conta demo partilhada (0002) tinha dois defeitos de desenho: dois visitantes ao mesmo tempo viam e desfaziam as mudanças um do outro, e o estado só voltava ao início com o cron de hora a hora. Numa app de portefólio, quem avalia pode estar a experimentar no mesmo minuto que outra pessoa.

## Decisão

Cada clique em "Ver a app sem conta" cria uma conta só para essa visita (`demo-<24 hex>`, email `@demo.invalid`, sem dados pessoais nem de saúde), montada pelo mesmo caminho do formulário, com uma sessão de 2 horas. O cron apaga as contas demo com mais de 2 horas e tudo o que fizeram vai em cascata pelas chaves estrangeiras. A quota de receitas continua por IP (6 por dia: um dia completo de 4 refeições e mais duas), e abrir demos tem um teto diário por IP (20) além do rate limiting por minuto. O backoffice exclui as contas demo das contagens e da lista.

## Alternativas

- **Manter a conta partilhada** (0002): mais simples, mas com os choques descritos.
- **Estado só no browser**: isolado, mas não mostraria a sessão, as quotas, a D1 nem a IA.
- **Contas demo num prefixo de tabela ou numa base à parte**: isolamento mais forte, com o custo de duplicar o caminho dos dados; o prefixo do id chega para distinguir e apagar.

## Consequências

- Isolamento real: nenhuma escrita de um visitante chega a outro.
- Cada visita custa cerca de 10 linhas (conta, sessão, perfil, plano e itens), que duram 2 horas. Com o teto de 20 por IP e por dia, no pior caso são algumas centenas de linhas por IP abusivo, e o cron limpa-as.
- `isDemoUser` passa a ser um prefixo. Os ids do Better Auth são alfanuméricos (sem hífen), por isso nenhuma conta real o pode ter. O teste do domínio fixa isto.

## Rever quando

O teto por IP não chegar (abuso distribuído). Aí, um desafio Turnstile antes de abrir a demo.
