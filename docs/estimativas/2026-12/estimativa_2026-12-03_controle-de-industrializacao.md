# Estimativa 03/12/2026 — Controle de Industrializacao (Comercial)

Pedido: PDF "Prompt - Modulo de Controle de Industrializacao (Orion)" (03/12/2026) + "Faça isso no modulo comercial por favor, me entregue pronto".
Etapas como o PDF manda (banco, XML, calculos, telas, vinculo e revisao, exportacao, OCR por ultimo).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ordem (tabelas, cliente, pedido, pagamentos) | 1h30 | cadastro novo com rotas | 1h30 | crm etapa 1 industrializacao | 7c4bb3c (lista de precos ~1h) | — | — | — |
| 2 | Importacao em lote + XML NF-e | 2h | parser + upload + jobs | 2h | idem | idem | — | — | — |
| 3 | Calculos e apuracao (testes dos casos de borda) | 1h30 | regra com testes | 1h30 | idem | — | — | — | — |
| 4 | Telas da ordem | 2h | 6 telas | 2h | idem | 9f826f3 (tela da proposta) | — | — | — |
| 5 | Vinculo automatico + revisao | 1h30 | algoritmo + tela | 1h30 | idem | — | — | — | — |
| 6 | Relatorio XLSX + PDF com snapshot | 1h30 | xlsx + puppeteer | 1h30 | idem | — | — | — | — |
| 7 | PDF escaneado (IA) | 1h | chamada a API | 1h | idem | — | — | — | — |

Medido antes: Comercial sem rotas em arquivo proprio (index.js); fornecedores e cadastro do Compras (tabela fornecedores); servidor tem xlsx,
puppeteer, multer, pdfkit; nao tem leitor de XML nem de PDF nem SDK de IA.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-03 --ate 2026-12-31 --grupos "Industrializacao=industrializacao|Industrializacao"`
