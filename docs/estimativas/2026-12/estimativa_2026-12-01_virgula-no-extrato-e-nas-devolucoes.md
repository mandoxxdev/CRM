# Estimativa 01/12/2026 — a virgula no resto do Extrato e os nomes na tela Devolucoes (D (297) 1 e 2) e a varredura das outras telas

Etapa 298 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 297.
So tela (cliente): nenhuma gravacao, nenhuma trava.

Medido antes (Fase 0, sobre `db3ba492`):
- **D (297) 1:** `client/src/components/almoxarifado/ExtratoMaterialModal.js` — cartoes do topo (:140, :147, :154, :161, :168), *Em lote
  impedido* (:183) e a frase (:202), saldo por localizacao (:247), reservas (:355-357) com o numero cru. `ExtratoMaterialModal.test.js:165-166`
  le *"2.5"*.
- **D (297) 2:** `DevolucoesAlmoxarifado.js` — `rotuloSaida` (:266) com `s.tipo` cru e `${s.quantidade} un`, mais devolvivel/devolvido/voltou
  crus (:280-287); a tabela (:326) `{d.quantidade}`. A busca das entregas e do servidor (requisicao, OS, data) — nao le o tipo.
- **Varredura:** ~60 pontos de quantidade crua em 20 telas e 15 `toFixed` (grep `\{...(quantidade|saldo|qtd)...\}` e `toFixed`). Tipo de
  movimento cru: so a tela Devolucoes. Os simples entram no item 2; os outros ficam listados no plano.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A virgula no Extrato e os nomes na tela Devolucoes | 45min | Etapa 297 mediu 0,7 h para duas fatias de tela | 45min | Etapa 298, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa298-virgula-no-extrato-e-nas-devolucoes.md` | horas.js, grupo "Etapa 298" | 0,8 h (pacote, rateado 1:1) | 30min | `30923135`, `7d771707`, `a087052f` |
| 2 | A virgula nas outras telas do almoxarifado (varredura) | 45min | idem (fatia de tela) | 45min | idem | idem | (no pacote) | 30min | `41e25767`, `a087052f` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 298=Etapa 298|virgula no extrato|virgula-no-extrato"`

## Fechamento (01/12/2026)

Execucao medida 0,8 h pelo horas.js (grupo "Etapa 298", depois do commit de fechamento `a087052f`), rateada 1:1 e arredondada para cima: 30min por
item, 1h no total. Estimado 1h30 (o minimo de 45min por item pedido para o pacote), realizado 1h: so tela, reaproveitando as funcoes das etapas
296 e 297. O item 1 cresceu dentro do tempo (a revisao final achou mais tres pontos no modal da tela Devolucoes). Conclusao para o WhatsApp:
`conclusao_2026-12-01_virgula-no-extrato-e-nas-devolucoes.txt`.
