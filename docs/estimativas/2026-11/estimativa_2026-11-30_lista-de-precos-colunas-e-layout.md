# Estimativa 30/11/2026 — Lista de Precos: ocultar colunas e layout

Pedido (print da lista GMP_Lista_precos_preliminar_rev00 importada, 9 abas): "nao gostei do layout, outra coisa, ao subir a planilha devo
poder apertar um botao para ocultar alguma coluna saca?".

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ocultar colunas (importacao + tela, gravado na lista) | 1h | rota nova + tela | 1h | — | 7c4bb3c (lista com abas, ~1h) | ~9min (rateio) | 15min | d779b1b |
| 2 | Tabela compacta + numeros pt-BR na leitura | 1h | tela + leitura | 1h | — | idem | ~8min (rateio) | 15min | d779b1b |

Medido antes, no print: valores "R$ 26,724.05" (sheet_to_json raw:false formata com o formato do Excel em ingles); "Coluna 13" quase
vazia; aba ativa com caixa (regra global de botao); linhas altas (descricao quebra). As ocultas vao no JSON listas_precos.abas.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Colunas=ocultar colunas|lista de precos"`

Fechamento: horas.js e4b63bd ~9min + d779b1b ~8min = ~17min, rateado meio a meio.
