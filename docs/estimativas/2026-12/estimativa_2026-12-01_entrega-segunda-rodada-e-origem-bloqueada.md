# Estimativa 01/12/2026 — a janela de entrega na segunda rodada (C569) e a origem da separacao em prateleira bloqueada (C570)

Etapa 287 do almoxarifado: **C569** e **C570** (`docs/almoxarifado-novidades-por-etapa.md`), a "proxima tarefa detalhada" dos planos da 285 e
da 286. Feature `specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, leitura do codigo sobre `feeaabd5`):
- C569: `saldo_entregavel_na_ordem` (Etapa 285) sai da simulacao da Fila (`dividirAteABloqueadaNaFila`), que numa segunda rodada nao bate com a
  conferencia da porta (`conferirAutomaticoPeloLote`). A porta (`entregarSemTrava`, `requisitionService.js` 3216-4003) faz TODAS as recusas antes
  da primeira baixa; o unico gravador antes da primeira baixa e a alcada (`verificarBloqueioLiberacao`) — o resto so le (conferido por grep:
  nenhum `dbRun` nem `registrarMovimentacao` fora das closures `baixar`). Caminho: um modo `simular` na propria porta (pula a alcada e a
  conferencia de material critico, para antes da primeira baixa) e, no detalhe, baixar o campo do ultimo item ate a previa passar.
- C570: a rota do detalhe ja junta a origem da separacao (`lsep`), mas nao manda se ela esta bloqueada; a tela (`itensEntregaDiretaImpedida`,
  `planejadaPendenteImpedida`, Etapa 231) so olha o lote da origem. Campo aditivo + as duas funcoes da tela.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A janela de entrega so sugere o que a entrega aceita, tambem na segunda entrega | 1h30 | fatia no motor ~1h15 a 1h30; a 285 (mesma tela e campo) mediu 0,8 h; a 284 0,9 h | 1h30 | Etapa 287, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa287-entrega-segunda-rodada-e-origem-bloqueada.md` | horas.js, grupo "Etapa 287" | 0,67 h (rateio do pacote) | 45min | `a76a6d7d`, `3e3f6e14`, `96b72cc5`, `1db7bc22`, `df362c6f` |
| 2 | Peca separada de prateleira bloqueada depois: o botao de entrega direta apagado com o motivo | 45min | fatia de tela com campo ~45 min | 45min | idem | horas.js, grupo "Etapa 287" | 0,33 h (rateio do pacote) | 30min | `3e3f6e14`, `b1847a6d`, `df362c6f` |

As duas rodam no mesmo pacote (mesma tela, mesmo detalhe); no fechamento a execucao do pacote e rateada pela estimada.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 287=Etapa 287|segunda rodada|origem bloqueada|entrega-segunda-rodada"`

## Fechamento (01/12/2026)

Execucao medida 1 h pelo horas.js (o pacote inteiro, grupo "Etapa 287", depois do commit de fechamento `df362c6f`), rateada pela estimada
(1h30 : 45min) -> 0,67 h e 0,33 h -> 45min e 30min (arredondado para cima). Estimado 2h15, realizado 1h15: abaixo da regua, porque a previa
foi a propria entrega em modo simular (sem extrair a conta, que o plano da 285 previa) e as revisoes rodaram em paralelo com a execucao e a
documentacao; a espera das suites (~1h, sozinhas) nao entra no horas.js. Conclusao para o WhatsApp:
`conclusao_2026-12-01_entrega-segunda-rodada-e-origem-bloqueada.txt`.
