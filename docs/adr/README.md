# Registos de decisões de arquitetura (ADR)

Cada ADR regista uma decisão com peso: o contexto, o que se escolheu, o que ficou de fora e quando vale a pena revê-la. A especificação diz *o que* o sistema faz; os ADR dizem *porque* é assim e não de outra forma.

| # | Decisão | Estado |
| --- | --- | --- |
| [0001](0001-contadores-de-operacao-na-d1.md) | Contadores de operação numa tabela da D1, não no Workers Analytics Engine | Aceite (4/11/2026) |
| [0002](0002-conta-demo-partilhada.md) | Uma conta demo partilhada, reposta a cada hora, com quota por visitante | Substituído pelo 0004 |
| [0003](0003-sessao-em-cookie-cifrado.md) | A sessão em cache num cookie cifrado durante 5 minutos | Aceite (18/12/2026) |
| [0004](0004-uma-conta-demo-por-visita.md) | Uma conta demo por visita, apagada pelo cron ao fim de 2 horas | Aceite (18/12/2026) |
| [0005](0005-ia-do-dia-completo-depois-da-resposta.md) | A IA do dia completo corre depois da resposta (job + polling) | Aceite (18/12/2026) |
| [0006](0006-tamanho-do-worker-e-localizacao.md) | Tamanho do Worker e onde corre (Turbopack, sem Smart Placement) | Aceite (18/12/2026) |
| [0007](0007-api-versionada-e-login-da-app.md) | API versionada; o login da app fica para quando houver app | Aceite (18/12/2026) |
| [0008](0008-dias-com-data.md) | Dias com data: "Comi isto hoje", opcional | Substituído pelo 0009 |
| [0009](0009-um-so-ecra-refeicoes.md) | Um só ecrã, "Refeições": a receita fica por cima dos alimentos | Aceite (25/12/2026) |

Formato: Contexto · Decisão · Alternativas · Consequências · Rever quando. Um ADR aceite não se reescreve; se a decisão mudar, escreve-se um novo que o substitui.
