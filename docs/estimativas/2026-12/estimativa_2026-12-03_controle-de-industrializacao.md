# Estimativa 03/12/2026 — Controle de Industrializacao (Comercial)

Pedido: PDF "Prompt - Modulo de Controle de Industrializacao (Orion)" (03/12/2026) + "Faça isso no modulo comercial por favor, me entregue pronto".
Etapas como o PDF manda (banco, XML, calculos, telas, vinculo e revisao, exportacao, OCR por ultimo).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ordem (tabelas, cliente, pedido, pagamentos) | 1h30 | cadastro novo com rotas | 1h30 | crm etapa 1 industrializacao | 7c4bb3c (lista de precos ~1h) | nao separado | nao separado | 193c899, 35f1824 |
| 2 | Importacao em lote + XML NF-e | 2h | parser + upload + jobs | 2h | idem | idem | nao separado | nao separado | 193c899, 35f1824 |
| 3 | Calculos e apuracao (testes dos casos de borda) | 1h30 | regra com testes | 1h30 | idem | — | nao separado | nao separado | 193c899 |
| 4 | Telas da ordem | 2h | 6 telas | 2h | idem | 9f826f3 (tela da proposta) | nao separado | nao separado | 35f1824 |
| 5 | Vinculo automatico + revisao | 1h30 | algoritmo + tela | 1h30 | idem | — | nao separado | nao separado | 193c899, 35f1824 |
| 6 | Relatorio XLSX + PDF com snapshot | 1h30 | xlsx + puppeteer | 1h30 | idem | — | nao separado | nao separado | 193c899, 35f1824 |
| 7 | PDF escaneado (IA) | 1h | chamada a API | 1h | idem | — | nao separado | nao separado | 193c899 |

Medido antes: Comercial sem rotas em arquivo proprio (index.js); fornecedores e cadastro do Compras (tabela fornecedores); servidor tem xlsx,
puppeteer, multer, pdfkit; nao tem leitor de XML nem de PDF nem SDK de IA.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-03 --ate 2026-12-31 --grupos "Industrializacao=industrializacao|Industrializacao"`

Fechamento (03/12/2026): `horas.js --grupos` mediu ~1.4 h no periodo (0.5 h no grupo Industrializacao) porque o codigo foi
commitado em bloco no fim do dia (5 commits em minutos) — a regua conta o intervalo entre commits e nao enxerga o dia de trabalho.
Realizado nao informado em vez de informar um numero falso; conclusao em conclusao_2026-12-03_controle-de-industrializacao.txt.
Licao para a regua: commitar por task (como o plano manda) para que o fechamento consiga medir.
