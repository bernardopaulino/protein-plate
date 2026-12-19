# 0003. A sessão em cache num cookie cifrado

**Estado:** aceite (18/12/2026).

## Contexto

Cada página da app e cada Server Action começam por ler a sessão. Sem cache, isso é uma ida à D1 antes de qualquer outra, e a D1 está na UE enquanto o Worker corre perto de quem pede. Gravar o dia chegava a 5 idas seguidas.

## Decisão

O `cookieCache` do Better Auth: depois de uma leitura na D1, a sessão fica 5 minutos num cookie cifrado (JWE, com o segredo do Better Auth), `httpOnly`. O `nextCookies` põe-no nas respostas das Server Actions e dos Route Handlers.

## Alternativas

- **Cookie só assinado** (`compact`, o padrão): mais barato, mas o nome e o email ficariam legíveis no cookie.
- **KV como cache de sessões**: mais uma peça, e o KV é eventualmente consistente (uma sessão apagada pode durar até 60 s noutras regiões, sem ganho sobre o cookie).
- **Réplicas de leitura da D1** (Sessions API): baixam a latência de todas as leituras, não só da sessão. Não excluem esta decisão; ficam para quando houver tráfego fora da Europa.

## Consequências

- A maioria dos pedidos poupa uma ida à D1.
- Uma sessão apagada noutro dispositivo continua válida aqui até 5 minutos. A app não tem "terminar sessão noutros dispositivos", e sair ou apagar a conta limpam o cookie no próprio browser.
- O cookie cresce cerca de 1 KB.

## Rever quando

Houver uma funcionalidade que precise de revogar sessões na hora (por exemplo, bloquear uma conta a partir do backoffice): aí, um `maxAge` mais curto ou a leitura direta nessas rotas.
