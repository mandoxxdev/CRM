# Estimativa 01/12/2026 — a janela de entrega com dois itens do mesmo material pre-preenche o que sai junto

Etapa 285 do almoxarifado: **C566** (`docs/almoxarifado-novidades-por-etapa.md`), a "proxima tarefa detalhada" dos planos da 283 e da 284.
Feature `specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, leitura do codigo sobre `ec93d661`):
- A tela pre-preenche por `quantidadesIniciaisEntrega` (`client/src/components/almoxarifado/RequisicoesList.js`), que divide
  `saldo_entregavel_lote` (o teto do item sozinho) entre os irmaos pela soma do que cada um tira; a mesma funcao alimenta a janela
  (`abrirModalEntrega`, `aplicarDetalhe`), a entrega de um clique (`handleConfirmarEntrega`) e o aviso de entrega direta impedida.
- A Fila ja usa a conta certa desde a 283: `dividirTetoDoLote` e depois `dividirAteABloqueadaNaFila` (`requisitionService.js`), sobre as linhas
  cruas da requisicao. A rota do detalhe (`GET /requisicoes/:id`, `routes/almoxarifado.js`) nao a chama; as linhas do detalhe nao trazem
  `controle_lote`/`controle_serie` (a funcao filtra por eles).
- Desde a 284 `lotesAteABloqueada` recebe a requisicao (as outras prateleiras das outras requisicoes descontam): a divisao ja passa
  `doMat[0].requisicao_id`, que as linhas do detalhe tem.
- Testes que ancoram o numero do item sozinho no detalhe: `[RN-283.13]` (`[3, 3]` do item 2) e os da 251/283 — nao mudam (campo novo aditivo).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A janela de entrega com dois itens do mesmo material vem preenchida com o que sai junto | 1h15 | fatia do almoxarifado tela + regra ~45 min a 1h; esta le o motor (a simulacao da 283) e muda a tela; a 284 (motor) mediu 0,9 h | 1h15 | Etapa 285, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa285-entrega-dois-itens-mesmo-material.md` | — | — | — | — |

Caminho escolhido (reversivel, o contrato proposto no plano da 283): campo aditivo por item no detalhe com o numero da Fila; a tela
pre-preenche o menor entre a conta dela e esse numero; o maximo digitavel nao muda.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Entrega dois itens=Etapa 285|dois itens do mesmo material|entrega-dois-itens"`
