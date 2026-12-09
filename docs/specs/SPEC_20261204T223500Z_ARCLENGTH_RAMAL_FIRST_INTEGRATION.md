# SPEC: integração Arclength↔Ramal (slice inicial)

## Intent

Fazer ArclengthContinuation falar com Ramal como capacidade nativa, começando pelo menor contrato útil: **despachar um job**, **acompanhar seu estado** e **preservar human in the loop** para ações sensíveis. Este slice existe para fast-forward da trilha de orquestração antes da integração Orca completa. Compilações e testes deste lane ocorrem no VPS. O propósito estratégico é habilitar **modelos locais simples** a competir com fluxos de modelos maiores em manutenção de sistemas, por meio de decomposição/orquestração e ferramentas determinísticas.

## Boundaries

- Não inclui, neste primeiro slice, UI gráfica nova para gestão completa de Orca.
- Não inclui ainda federation multi-hop arbitrária dentro do produto; o slice fala com uma base URL Ramal configurada.
- Não inclui execução autônoma sem confirmação humana para operações sensíveis.
- Não redefine o protocolo Ramal; o produto consome contratos já existentes.
- Não resolve toda a dívida de marca; apenas não pode ampliá-la.
- Não entrega ainda a suite completa de benchmark, mas já não pode impedir a sua instrumentação posterior.

## Acceptance

Verificações esperadas para este slice:

1. Existe SPEC e implementação mínima para um comando de CLI Arclength que envia um job ao Ramal e retorna identificador/estado inicial.
2. Existe comando de CLI Arclength que consulta estado do job no Ramal e mostra status/artefatos de modo legível.
3. Jobs classificados como operacionais/sensíveis exigem confirmação humana explícita antes do despacho.
4. Há testes unitários para serialização/validação do pedido e para o gate de confirmação humana.
5. Há E2E de CLI exercendo o fluxo mínimo contra um endpoint Ramal de teste.
6. O runbook deste lane indica o VPS como lugar de compile/test/e2E.
7. O desenho do comando e do payload preserva espaço para futura coleta de métricas de benchmark (tempo, artefatos, intervenção humana, runtime/modelo).
