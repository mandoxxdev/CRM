# Estimativa 29/12/2026 — revisoes, seguranca, pacotes e acabamentos (28h45)

Pedido do Andre (29/12/2026): planejar a semana; sem fila de pedidos, montar revisao, seguranca, review, pacotes e outras tarefas uteis.
Fontes: o defeito de tela achado nos prints de 20-26/12 (Contas a Pagar); a proxima tarefa detalhada do plano da 381
(`docs/superpowers/plans/2026-12-21-crm-etapa381-continuacoes-3.md`, resto da B1917); o "nao coberto" da analise de seguranca de 21/12
(dono registro a registro em Compras, Operacional, Producao; pasta `backend/` antiga, 14 arquivos versionados); `npm audit` do server
(4: tar via sqlite3, minimatch via archiver); B1900-B1903 (sqlite3 sem manutencao -> Postgres).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Contas a Pagar: botoes encavalados | 45min | ajuste de tela | 45min | 382 | ajuste pontual de tela | 0.1 h | 30min | c26c010d |
| 2 | Mensagens com nome tecnico do campo | 2h | 380/381 (2h30, 1h30) | 2h | 382 | continuacoes 380/381 | 1.6 h | 1h45 | 784c3fe3, 65a436f8, 5e42f14f |
| 3 | Revisao de telas (botoes, textos cortados) | 3h | — | 3h | 383 | fatias de tela em pacote | — | — | — |
| 4 | Seguranca 1: dono por registro (Compras, Operacional) | 3h | 379 (3h) | 3h | 384 | regras de acesso 379 | — | — | — |
| 5 | Seguranca 2: dono por registro (Producao, Frota, Financeiro) | 2h30 | 379 | 2h30 | 384 | regras de acesso 379 | — | — | — |
| 6 | Atualizacao de pacotes | 1h30 | pacotes-grandes (2h) | 1h30 | — | pacotes 21/12 | — | — | — |
| 7 | Pasta antiga sem uso | 1h | — | 1h | — | tirar campo/aviso simples x2 | nao feito | 0 | — (a pasta e do Matheus: nao apagada sem ele) |
| 8 | Revisao do que entrou em dezembro | 2h30 | — | 2h30 | 385 | revisao + fix-round | — | — | — |
| 9 | Backup volta inteiro | 1h30 | — | 1h30 | — | media com prova | — | — | — |
| 10 | Desempenho com muitos dados | 2h30 | — | 2h30 | 386 | media x2 | — | — | — |
| 11 | Conferencias que falham as vezes | 1h30 | 82cd5ee6 (~30min cada) | 1h30 | — | ajuste de teste | — | — | — |
| 12 | Manuais de dezembro x telas | 2h | — | 2h | — | documentacao | — | — | — |
| 13 | Levantamento da troca para Postgres | 2h | — | 2h | — | levantamento | — | — | — |
| 14 | Acabamento visual das telas mais feias | 3h | — | 3h | 383 | fatias de tela em pacote | — | — | — |

Medir no fechamento (assunto dos commits com o prefixo):
`--grupos "Botoes=^Botoes;Mensagens=^Mensagens;Telas=^Revisao de telas;Seg1=^Seguranca 1;Seg2=^Seguranca 2;Pacotes=^Pacotes 3;Pasta=^Pasta antiga;Revisao=^Revisao dezembro;Backup=^Backup;Desempenho=^Desempenho;Instaveis=^Instaveis;Manuais=^Manuais;Postgres=^Postgres;Visual=^Visual"`

Fora do plano de proposito: token no navegador (troca grande, mexe no login de todos); falhas da area do Matheus (Propostas, Lista de Precos);
limpeza do historico do git (com o Matheus). A semana fecha o mes: resumo de dezembro junto com o relatorio.
