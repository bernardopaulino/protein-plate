# 0006. Tamanho do Worker e onde corre

**Estado:** aceite (18/12/2026).

## Contexto

O TTFB das páginas públicas em produção variou entre 150 e 620 ms, sempre com `x-opennext-cache: HIT`. Com a página já em cache, o que varia é o arranque a frio do Worker, que tem de carregar e avaliar o script inteiro. Há duas alavancas: o tamanho do script e onde o Worker corre.

## O que se mediu

`wrangler deploy --dry-run` depois de `opennextjs-cloudflare build`:

| Build | Worker | Comprimido | JS inicial da página inicial | JS inicial de /alimentos |
| --- | --- | --- | --- | --- |
| Turbopack (atual) | 17,5 MB | 3,6 MB | 208 KB gzip | 214 KB gzip |
| webpack (`next build --webpack`) | 12,7 MB | 2,5 MB | 270 KB gzip | 199 KB gzip |

Pelo mapa de fontes, cerca de 11 MB são o servidor do Next. Do código da app, os dois blocos maiores são o Better Auth (cerca de 420 KB) e o AI SDK (cerca de 360 KB). O Turbopack copia cada um para cada contexto que o usa (SSR, rotas, Server Actions): o Better Auth aparece 7 vezes e o AI SDK 3. O Zod clássico soma 840 KB, mas é uma só cópia.

## Decisão

- **Ficar com Turbopack.** O webpack corta 31% do Worker, mas põe mais 62 KB de JavaScript na página inicial, que é a mais vista e chega a quem ainda não conhece a app. O arranque a frio paga-se uma vez por isolate. O JavaScript do browser paga-se em todas as visitas, num telemóvel. O limite do plano Workers Paid (10 MB comprimido) está longe.
- **Sem Smart Placement.** A D1 está na UE e quase todo o público está em Portugal, por isso o Worker já corre perto da base de dados. Com Smart Placement, o Worker inteiro iria para junto da D1, incluindo as páginas servidas da cache, e perderia a vantagem de responder do ponto da Cloudflare mais perto de cada pessoa. O ganho só existe para quem está longe da UE. Também não há réplicas de leitura da D1 (Sessions API), porque os pedidos mais frequentes escrevem e precisam de ler o que acabaram de escrever.

## Rever quando

- O Next ou o OpenNext deixarem de duplicar módulos por contexto no Turbopack: medir de novo com o mesmo comando.
- O público passar a ter uma fatia relevante fora da Europa: experimentar Smart Placement (`"placement": { "mode": "smart" }` no `wrangler.jsonc`) em staging e comparar o TTFB das rotas com D1 e das páginas em cache.
- O arranque a frio aparecer nos tempos de resposta das rotas autenticadas (os registos do Worker trazem `cpuTime` e `wallTime`).
