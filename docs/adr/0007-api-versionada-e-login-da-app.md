# 0007. API versionada; o login da app fica para quando houver app

**Estado:** aceite (18/12/2026).

## Contexto

As rotas de receitas são o contrato que a app móvel vai usar (React Native, mais tarde). Uma app instalada não se atualiza ao mesmo tempo que o servidor: durante semanas, versões antigas continuam a chamar a API. Sem versão no caminho, qualquer mudança incompatível parte essas instalações.

O login também tem de mudar para a app. O Better Auth guarda a sessão num cookie (`pp.session_token`, mais a cache cifrada do ADR 0003). Uma app nativa não tem cookies de origem nem o fluxo de OAuth do browser.

## Decisão

- As rotas passam para `/api/v1/recipes`, `/api/v1/recipes/day` e `/api/v1/recipes/day/<jobId>`. Os caminhos sem versão continuam como o mesmo handler (o ficheiro só reexporta), para as páginas que estejam abertas durante um deploy. Uma mudança incompatível cria `/api/v2/…`, e a v1 só sai quando os contadores mostrarem que já ninguém a usa.
- O login da app **não se faz agora**. Quando houver app: o plugin `bearer` do Better Auth (o mesmo token de sessão, enviado em `Authorization`), com o login nativo da Apple e da Google a trocar o `idToken` por uma sessão (`signIn.social` com `idToken`). As rotas não mudam, porque `getSession` já lê os cabeçalhos do pedido. Falta só acrescentar à allowlist os endpoints de que a app precisar.

## Porquê agora só a versão

A versão no caminho é barata hoje e cara depois de a primeira app sair. O bearer, pelo contrário, abre uma segunda forma de autenticação que hoje ninguém usaria. Teria de ser defendida (tokens fora de cookies `HttpOnly`, revogação, a allowlist) sem nenhum cliente que a justifique.

## Consequências

- O browser chama `/api/v1/…`, e os testes e2e confirmam que os dois caminhos respondem igual.
- As Server Actions não são API pública. A app vai precisar de rotas para o que hoje passa por elas (o dia, as preferências), e essas rotas nascem já em `/api/v1`.
