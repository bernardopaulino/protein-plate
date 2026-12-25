# 0009. Um só ecrã, "Refeições": a receita fica por cima dos alimentos

**Estado:** aceite (25/12/2026). Implementado. Substitui o [0008](0008-dias-com-data.md).

## Contexto

A app tinha dois ecrãs para a mesma pergunta. O "Hoje" dizia o que comer (alimentos em porções, um número grande, uma barra, sugestões para fechar a meta, "Comi isto hoje" e a semana) e as "Receitas" diziam como cozinhar, com a sua própria escolha de refeição e de alimentos. Uma receita só chegava ao dia com "Pôr no meu dia", que trocava os alimentos por uma conversão aproximada dos ingredientes em meias porções.

O "Hoje" também prometia mais do que é: um plano que se repete, e não o que se passou naquele dia. Marcar dias puxava para o diário que a app quer evitar.

## Decisão

1. **Um ecrã, `/refeicoes`**, com uma linha por refeição. Cada refeição são alimentos em porções reais **ou** uma receita feita com eles. Sem barra de separadores: o Perfil é um ícone.
2. **A receita fica por cima dos alimentos.** É uma linha em `meal_recipes`; os `plan_items` da refeição não mudam. Com receita, a refeição conta a proteína de uma dose dela. "Voltar aos alimentos" apaga a linha.
3. **Mudar os alimentos de uma refeição tira-lhe a receita**, no servidor, seja qual for o caminho (ecrã, catálogo, preferências). A receita continua em "As tuas receitas".
4. **A receita entra na refeição no servidor**, quando fica pronta, e não por um segundo pedido do browser.
5. **"Comi isto hoje", a semana, a barra e "Para fechar a meta" saem.** Os dias já marcados ficam na tabela `day_logs` e na exportação de dados.

## Alternativas

- **Manter os dois ecrãs e melhorar cada um:** a pessoa continuava a escolher a refeição duas vezes.
- **Continuar a converter a receita em alimentos:** a conversão arredondava as quantidades, perdia a despensa e não dava para voltar atrás.
- **Guardar a receita como um item da refeição:** pedia uma migração e misturava duas coisas com regras diferentes (porções de 0,5 e doses).

## Consequências

- Sem migração: `meal_recipes` já existia. A versão anterior da app continua a ler os mesmos dados.
- Os endereços antigos (`/o-meu-dia`, `/receitas`, `/receitas/nova`, `/receitas/dia`, `/receitas/dia/ver`) redirecionam para `/refeicoes` com 307, para se poder voltar atrás.
- `/receitas/<id>` fica como estava: é público e partilha-se.
- A app móvel começa com um ecrã principal em vez de três.

## Rever quando

- As pessoas pedirem para ver o que comeram noutros dias: os dados do 0008 ainda existem.
- Houver mais do que um plano por pessoa (dia de treino, dia de descanso).
