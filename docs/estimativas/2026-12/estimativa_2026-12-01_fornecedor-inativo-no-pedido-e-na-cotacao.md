# Estimativa 01/12/2026 — fornecedor inativo fora do pedido e da cotacao

Etapa 303 (Compras; numeracao unificada, continua da 302 do almoxarifado). Escolhida na Fase 0 pela lista "O que ainda NAO existe em
Compras depois da 41" (`specs/modulo-compras/README.md`): "`assertFornecedor` olhando status nas portas de pedido" — declarado desde a
Etapa 40 (D5: "pedido com fornecedor inativo continua 201"), sem decisao de negocio pendente: o "Gerar pedido" da cotacao (Etapa 41,
RN-F11) e o vinculo fornecedor x material (Etapa 212, RN-212.02) ja recusam o inativo — o caminho reversivel ja esta escolhido na base.

Medido antes (Fase 0, sobre `af41fac0`):
- `server/services/compras/pedidoCompraService.js:439` `assertFornecedor` so confere que existe; chamado em `criarPedido` (:695, que serve o
  `POST /api/compras/pedidos`, a importacao de planilha :1564 e o "Gerar pedido" :196 da cotacao) e em `atualizarPedido` (:908).
- `server/services/compras/cotacaoService.js:115/:137` criar/atualizar cotacao usam o mesmo `assertFornecedor`; `gerarPedidoDaCotacao` (:193-195)
  ja recusa inativo com `FORNECEDOR_INATIVO_CONVERSAO` (:40).
- Tela: `client/src/components/compras/PedidoCompraForm.js:477/:961` e `CotacaoForm.js:90/:255` listam TODOS os fornecedores de
  `GET /compras/fornecedores` (inclui `status`), sem filtro nem marca. `FornecedoresDoMaterial.js:46` ja filtra (NULL = ativo).
- Testes que congelam o "inativo aceito" e mudam de lado: `comprasCotacaoRotas.api.test.js:78` e
  `comprasFornecedorCotacaoIntegracao.api.test.js:59`.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O pedido e a cotacao recusam fornecedor inativo (com importacao; antigo continua salvando) | 1h | Etapa 281 (0,2 h, tela so) + regra no servidor com dois testes que viram; "mudanca pequena com regra" | 1h | Etapa 303, `docs/superpowers/plans/2026-12-01-compras-etapa303-fornecedor-inativo-no-pedido-e-na-cotacao.md` | horas.js, grupo "Etapa 303" | — | — | — |
| 2 | A lista de fornecedores do pedido e da cotacao so com ativos, o gravado marcado "(inativo)" | 45min | ajuste de tela em duas telas com teste | 45min | idem | idem | — | — | — |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 303=Etapa 303|fornecedor inativo"`
