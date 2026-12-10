# Estimativa 09/12/2026 — proximos desenvolvimentos

Pedido do Andre: "gera a projecao de tempo pros proximos desenvolvimentos". Fila medida nos planos mais recentes de cada modulo
(proxima tarefa detalhada). Itens que dependem de resposta de negocio (Compras item 9 da compradora, recusa de CNPJ/e-mail, Frota:
os 4 veiculos, secao 3, D12, C5) e a area do Matheus (Propostas, Comercial/Industrializacao) ficam fora.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Historico de precos na ordem certa (G19) | 45min | cadastro do Compras pequeno | 45min | Compras 309 (plano no stash@{0}) | 308: 45min | — | — | — |
| 2 | Mascara de CNPJ no modal do grupo | 45min | idem | 45min | Compras 309 | 307: 30min | 0,1 h (~6min) | 30min | `b0b35a3a`, `45d82406` |
| 3 | D (293) 1: lote + saldo negativo + padrao bloqueada, recusa antes de baixar | 1h30 | fatia de motor | 1h30 | Almoxarifado 325 | 289-297: 45min a 1h15 | 0,2 h (~13min) | 30min | `23f853df`, `d60bfea5` |
| 4 | D (289) 2: serie de lote esvaziado por outro item da mesma entrega | 1h | fatia de motor + janela | 1h | Almoxarifado 326 | 290/292: 45min a 1h | 0,6 h (~38min) | 45min | `f5ec6acf` e o fechamento |
| 5 | Frota D21: status da manutencao validado | 45min | regra pequena | 45min | Frota 327 | Frota 13: 45min | 0,1 h (~6min) | 30min | `c3cf0193`, `4fa6079d` |
| 6 | Frota D22: portal recarrega veiculos ao abrir a Saida | 30min | ajuste de tela | 30min | Frota 328 | — | 0,1 h (~5min) | 30min | `7adddbca`, `454506a0` |

Os itens 1 e 2 substituem a estimativa de 01/12 que esta no stash@{0} (nunca enviada): ao retomar a 309, descartar os dois arquivos
de estimativa do stash.

Medir no fechamento: `--grupos "Historico=historico de precos|Etapa 309;CNPJ grupo=mascara de CNPJ;Lote negativo=D \(293\) 1|saldo negativo;Serie esvaziada=D \(289\) 2;Status manutencao=status da manutencao|D21;Portal=portal|D22"`
