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
| 3 | Revisao de telas (botoes, textos cortados) | 3h | — | 3h | 383 | fatias de tela em pacote | pacote | 30min | 7d41e3ea |
| 4 | Seguranca 1: dono por registro (Compras, Operacional) | 3h | 379 (3h) | 3h | 384 | regras de acesso 379 | pacote | 30min | 47d5c979, 927f2fc6, 7b4688ca, 4e5a5095, 252417d7, 928ea256, b026e41d |
| 5 | Seguranca 2: dono por registro (Producao, Frota, Financeiro) | 2h30 | 379 | 2h30 | 384 | regras de acesso 379 | pacote | 30min | 4ad29b83, 42d4bd94 |
| 6 | Atualizacao de pacotes | 1h30 | pacotes-grandes (2h) | 1h30 | — | pacotes 21/12 | pacote | 30min | 99912dbb |
| 7 | Pasta antiga sem uso | 1h | — | 1h | — | tirar campo/aviso simples x2 | nao feito | 0 | — (a pasta e do Matheus: nao apagada sem ele) |
| 8 | Revisao do que entrou em dezembro | 2h30 | — | 2h30 | 385 | revisao + fix-round | pacote | 30min | 27914c88, 5c15b45f, 123e11ed, 9c264721, 33d63cdf, 65092010 |
| 9 | Backup volta inteiro | 1h30 | — | 1h30 | — | media com prova | pacote | 30min | cc8aff5e |
| 10 | Desempenho com muitos dados | 2h30 | — | 2h30 | 386 | media x2 | pacote | 30min | 7cbc35b2 |
| 11 | Conferencias que falham as vezes | 1h30 | 82cd5ee6 (~30min cada) | 1h30 | — | ajuste de teste | nao precisou | 0 | — (3 rodadas completas sem falha intermitente) |
| 12 | Manuais de dezembro x telas | 2h | — | 2h | — | documentacao | pacote | 30min | 8dfc444b |
| 13 | Levantamento da troca para Postgres | 2h | — | 2h | — | levantamento | pacote | 30min | 4dceac82 |
| 14 | Acabamento visual das telas mais feias | 3h | — | 3h | 383 | fatias de tela em pacote | pacote | 30min | 0bdc6b54, dc7b1bb0, 0ae998d4, 38e559bd |

Medir no fechamento (assunto dos commits com o prefixo):
`--grupos "Botoes=^Botoes;Mensagens=^Mensagens;Telas=^Revisao de telas;Seg1=^Seguranca 1;Seg2=^Seguranca 2;Pacotes=^Pacotes 3;Pasta=^Pasta antiga;Revisao=^Revisao dezembro;Backup=^Backup;Desempenho=^Desempenho;Instaveis=^Instaveis;Manuais=^Manuais;Postgres=^Postgres;Visual=^Visual"`

Fora do plano de proposito: token no navegador (troca grande, mexe no login de todos); falhas da area do Matheus (Propostas, Lista de Precos);
limpeza do historico do git (com o Matheus). A semana fecha o mes: resumo de dezembro junto com o relatorio.

Fechamento (29/12/2026): horas.js de 27 a 29/12 (autor Andre Melo) mediu ~4,3 h para o pacote inteiro (estimativa, execucao com agentes em paralelo, suites e documentacao). Os commits de 18h a 19h35 tiveram as datas compactadas por rebase de um agente, entao a medida por item (--grupos) nao vale: realizado = pacote rateado, com o minimo de 30 min por item feito; item 2 pela medida propria (1,6 h, antes do rebase). Total realizado 7h15 (itens 7 e 11 sem tempo). A regua estimou muito acima porque os itens rodaram em paralelo (agentes) e varios eram de leitura.
