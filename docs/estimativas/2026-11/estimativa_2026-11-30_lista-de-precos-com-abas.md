# Estimativa 30/11/2026 — Lista de Precos com abas

Pedido (print da tela vazia): "melhore essa parte de lista de precos, vou subir uma planilha, mas tem que ser algo super profissional, tipo
assim: tem que ter abas e etc".

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Importar todas as abas (janela de importacao, cabecalho achado) | 1h | servidor (colunas novas + formato) + tela | 1h | — | 5e21469 (busca do cliente) | ~30min (rateio) | 30min | 7c4bb3c |
| 2 | Tela com abas, busca em todas, tabela | 1h | tela grande | 1h | — | 9f826f3 (tela da proposta) | ~30min (rateio) | 30min | 7c4bb3c |

Medido antes: ListaPrecos.js le so wb.SheetNames[0], sheet_to_json com o cabecalho na linha 1, nome por window.prompt. Servidor
(index.js ~17200): listas_precos (colunas JSON) e listas_precos_itens (dados JSON, busca); itens com q/limit/offset. express.json 15mb.
Testes existentes: listaPrecosGrava.api.test.js (formato antigo colunas/itens - continua aceito).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Lista de precos=lista de precos|listas-precos"`

Fechamento: horas.js 9ae12db ~50min + 7c4bb3c ~9min = ~1h, rateado meio a meio.
