# Documentação

| Documento | Para quê |
| --- | --- |
| [`especificacao.md`](especificacao.md) | Fonte de verdade: produto, regras de domínio, dados, API, segurança, design, qualidade. Ler a secção relevante antes de cada tarefa. |
| [`arquitetura.md`](arquitetura.md) | Como o código está organizado: camadas de `src/`, quem pode importar o quê (verificado pelo ESLint), fluxos principais, onde pôr código novo. |
| [`setup.md`](setup.md) | Contas, segredos e ambientes (local, staging, produção) e a checklist de lançamento. |
| [`adr/`](adr/README.md) | Registos de decisões de arquitetura: porque é assim e o que ficou de fora. |
| [`backoffice.md`](backoffice.md) | O painel do dono (`admin/`): o que mostra, o que nunca mostra, segurança, Cloudflare Access. |
| [`plano-app-mobile.md`](plano-app-mobile.md) | Plano completo da app mobile (Expo): decisões, monorepo, API, login, ecrãs, testes, builds, fases e como começar. |
| [`auditoria-app-mobile.md`](auditoria-app-mobile.md) | Auditoria de 19/12/2026 para planear a app mobile: o que já serve, os bloqueios (login, API, pacote partilhado), decisões e plano por fases. |
| [`case-study.md`](case-study.md) · [`case-study.en.md`](case-study.en.md) | O case study do projeto, em português e em inglês. |
| [`alimentos.csv`](alimentos.csv) | A lista aprovada dos 168 alimentos (curadoria inicial). A fonte de verdade é `content/foods/`. |
| [`screenshots/`](screenshots) | Capturas usadas nos READMEs e no case study. |

Na raiz do repositório:

| Documento | Para quê |
| --- | --- |
| [`README.md`](../README.md) · [`README.pt.md`](../README.pt.md) | Apresentação, resultados e como correr em local. |
| [`CLAUDE.md`](../CLAUDE.md) | Instruções para o Claude Code: stack, comandos e regras que nunca se quebram. |
| [`PRODUCT.md`](../PRODUCT.md) | Contexto de produto e de marca (público, tom, princípios). |
| [`DESIGN.md`](../DESIGN.md) | O sistema de design: cores, tipografia, componentes, movimento. |

Quando uma decisão mudar, atualiza a especificação no mesmo commit; quando mudar a forma do código (uma camada, uma pasta, uma regra de importação), atualiza a `arquitetura.md`.
