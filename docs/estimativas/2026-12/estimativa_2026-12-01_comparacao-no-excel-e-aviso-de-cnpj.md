# Estimativa 01/12/2026 — comparacao de cotacoes no Excel e aviso de CNPJ no fornecedor

Etapa 305 (Compras; numeracao unificada, continua da 304). Item 1 e a "proxima tarefa detalhada" do plano da 304. Como ficou abaixo de
1h, o pacote leva um segundo item visivel da lista de candidatos descartados da 304 que nao precisa de resposta de negocio.

Medido antes (Fase 0, sobre `318be290`):
- Item 1: `client/src/utils/exportExcel.js` ja tem `exportToExcel` e `exportMultipleSheets` (json_to_sheet: numero fica numero). A aba
  Cotacoes ja exporta por `exportToExcel` (`Compras.js:383`). A comparacao inteira sai de `montarComparacao` (`comparacaoDeCotacoes.js`);
  a planilha so traduz colunas/linhas, sem recalcular o destaque. So tela, sem rota.
- Item 2: `client/src/utils/cnpj.js` ja tem `validarCNPJ` (modulo 11) e a ficha (`FornecedorFicha.js`) so usa para a consulta
  automatica; salvar com CNPJ de digito errado passa calado. `GET /api/compras/fornecedores?search=` ja busca no `cnpj` (LIKE), entao o
  "ja cadastrado" e duas leituras (mascarado e so digitos) e um filtro por digitos na tela — sem rota nova. A 304 descartou o `UNIQUE`
  (bloqueio) porque as duplicatas antigas sao decisao do Compras; o **aviso** nao bloqueia e nao precisa dessa resposta (letra B).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Comparacao de cotacoes no Excel (botao, duas folhas, numeros como numeros) | 45min | Etapa 304 (tela de comparacao inteira, 0,7 h) | 45min | Etapa 305, `docs/superpowers/plans/2026-12-01-compras-etapa305-comparacao-excel-e-aviso-cnpj.md` | horas.js, grupo "Excel" | 0,2 h | 30min | `9c48dc53`, `979e3960` (fechamento `ab23bd71`, rateado) |
| 2 | Aviso de CNPJ com digito errado ou ja cadastrado em outro fornecedor (so aviso) | 45min | Etapa 192 CPF no fornecedor (~30 a 45 min, tabela da skill) | 45min | idem | horas.js, grupo "CNPJ" | 0,1 h | 30min | `60fe851e` (fechamento `ab23bd71`, rateado) |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Excel=Etapa 305.*(Excel|planilha|comparac)|comparacao no excel;CNPJ=Etapa 305.*CNPJ|aviso de cnpj"`

## Fechamento (01/12/2026)

Execucao medida pelo horas.js depois do commit de fechamento `ab23bd71`: Excel 0,2 h, CNPJ 0,1 h; o fechamento (~2min) e a estimativa
(~2min) rateados pela metade. Arredondado para cima no minimo de 30min por tarefa: 30min + 30min = 1h. Estimado 1h30: o grosso do tempo
foi a suite da tela e as sabotagens, que o horas.js nao conta como sessao (o intervalo entre commits e o que mede).
Conclusao para o WhatsApp: `conclusao_2026-12-01_comparacao-no-excel-e-aviso-de-cnpj.txt`.
