# 0002. Uma conta demo partilhada

**Estado:** substituído pelo [0004](0004-uma-conta-demo-por-visita.md) (18/12/2026).

## Contexto

O login é só Google ou Apple. Quem avalia o projeto (recrutadores, outros engenheiros) muitas vezes não quer dar uma conta para ver uma app de portefólio, e sem conta só via a página inicial e o catálogo.

## Decisão

"Ver a app sem conta" abre uma sessão de 2 horas numa conta fixa (`DEMO_USER_ID`), sem dados pessoais nem de saúde e montada pelo mesmo caminho do formulário. O cron repõe-na a cada hora. Não se apaga. Cada visitante (HMAC diário do IP) tem a sua quota de receitas novas: 3 por dia (`QUOTA_DEMO`). Abrir a demo passa pelo mesmo rate limiting das receitas.

## Alternativas

- **Uma conta efémera por visitante** (criada ao clicar e apagada pelo cron): isola de verdade (ninguém vê as mudanças de outro, sem conflitos de revisão entre visitantes), mas cria linhas por clique e precisa de mais limites contra abuso. É o passo natural se a demo tiver tráfego a sério.
- **Dados de exemplo só no browser**: sem servidor, mas não mostraria o que o projeto tem de interessante (sessão, quotas, D1, IA).
- **Login com email e palavra-passe de demonstração**: palavras-passe partilhadas em público e um caminho de login que a app não tem.

## Consequências

- Dois visitantes ao mesmo tempo veem as mudanças um do outro até à reposição; a concorrência otimista do dia avisa-os em vez de perder escritas em silêncio.
- A quota é por IP: visitantes atrás do mesmo NAT partilham-na, e quem muda de IP ganha outra. Isso chega para proteger o custo, que tem ainda o limite global.
- A sessão demo não tem peso nem alergias, por isso nunca toca nos dados de saúde.

## Rever quando

Houver queixas de visitantes a chocar no mesmo dia, ou abuso da quota por IP: aí, uma conta efémera por visitante.
