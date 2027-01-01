# Estimativa 01/01/2027 — o restante da semana 27/12-02/01 (14h15)

Pedido do Andre (01/01/2027): planejar de uma vez o que preenche a semana e executar ate o fim, sem rodadas picadas. Realizado da semana
antes deste lote: 12h45 (conclusoes de 29/12, 30/12 e 01/01) + a Etapa 391 em andamento (estimativa `separacao-ultimos-numeros`, 2h30).
Fonte das tarefas: medicao de 01/01 nos mapas e no codigo (o que o mapa dava como falta e ja existia foi descartado: localizacoes vazias,
codigo gerado, sugestao de localizacao, urgencia/material de cliente na regra, fila da lane simples, lembrete por e-mail, km do gestor).
Fora por esperar resposta: B56 (bloqueio pela Qualidade), B11 (dupla aprovacao do ajuste), tabela de conversoes (Compras). Fora: D (365) 1 (sem caso medido).
Regua: medida desta semana (fatia de motor com agente 0,2-0,3 h + a suite completa, ~40 min, que entra na tarefa pelo prefixo da conclusao).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Fabrica: tirar a maquina da OP (plano 374) | 30min | ajuste pontual | 30min | 392 | P | 0.2 h | 30min | 3dc783e9, 4e107399 |
| 2 | Relatorio remessas atrasadas | 45min | 340 | 45min | 392 | P | 0.1 h | 30min | 171183ba |
| 3 | Relatorio requisicoes atrasadas | 45min | 340 | 45min | 392 | P | 0 h | 30min | db32162f |
| 4 | Alerta emprestimo vencido | 45min | 361 (cartao) | 45min | 392 | P | 0.1 h | 30min | 900aa775 |
| 5 | Relatorio saldo por prateleira | 1h15 | M | 1h15 | 393 | M | 0.2 h | 30min | 595c7865, bc0622d2, 53247778 |
| 6 | D (287) 1 | 1h | 389-391 | 1h | 394 | G | nao se reproduz | 0 | — (D (394) 1: 550 requisicoes medidas, sem codigo) |
| 7 | D (369) | 1h | 389-391 | 1h | 394 | G | nao se reproduz | 0 | — (D (394) 2: 84 itens do caso, sem codigo) |
| 8 | D (371) 2 fracao | 1h | 389-391 | 1h | 395 | G | 0.5 h (com a medida de 6 e 7) | 30min | 45b0754c, cb355c1d |
| 9 | D (366) 1-5 | 1h15 | 389-391 | 1h15 | 395 | G | 0.3 h | 30min | d3ed72ff, ee606905 |
| 10 | D (390) 1 saldo negativo | 1h | 389-391 | 1h | 396 | G | 0.4 h | 30min | 27223a39, 0789224a |
| 11 | D (370) 2 + D (368) | 1h15 | 389-391 | 1h15 | 396 | G | 0.1 h | 30min | 6e058130 |
| 12 | D (371) 3 custo das previas | 1h | 389-391 | 1h | 397 | G | 0.2 h | 30min | 76399c45 |
| 13 | D (288) 1 | 1h | 389-391 | 1h | 397 | G | 0.1 h | 30min | 28c92165, ca4d291b |
| 14 | Docs velhos (Frota 91/105, Fabrica 01 90-92 e 03, mapa almox 02/06/16) | 30min | — | 30min | — | P | 0.1 h | 30min | e9a338e9, 2fa36e78, 6b5aef06 |
| 15 | Clique nas telas da semana | 1h15 | 387/388 (0,7 h) | 1h15 | — | clique | 0.5 h | 30min | 3af28f63 |

Medir no fechamento (prefixos): `--grupos "Maquina=^Maquina da OP;Remessas=^Remessas atrasadas;ReqAtrasadas=^Requisicoes atrasadas;Emprestimo=^Emprestimo vencido;SaldoPrateleira=^Saldo por prateleira;D287=^Segunda rodada;D369=^Planejada sem lote;Fracao=^Fracao;D366=^Janela do irmao;Negativo=^Saldo negativo;D370=^Fila seguida;Custo=^Custo das previas;D288=^Sai junto;Docs=^Docs velhos;Clique=^Clique semana"`

Fechamento (01/01/2027): realizado 6h30 (itens 6 e 7 medidos sem reproducao, 0). Suites completas rodadas depois de 391+392, 393+394 e 395 (ver commits de medicao). Clique: tudo passou, nenhum defeito de codigo; 3 roteiros do guia corrigidos.
