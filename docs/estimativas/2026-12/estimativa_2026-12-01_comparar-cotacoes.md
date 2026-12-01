# Estimativa 01/12/2026 — comparar cotacoes lado a lado

Etapa 304 (Compras; numeracao unificada, continua da 303). Escolhida pela "proxima tarefa detalhada" do plano da 303: (a) o item
"`cidade`/`estado`/`cep` na tela" da lista "O que ainda NAO existe em Compras" estava desatualizado (a ficha tem CEP com consulta,
cidade e estado desde a Etapa 34, `977c6022`, 06/10/2026) — so correcao da spec, sem item de estimativa; (b) comparar cotacoes.

Medido antes (Fase 0, sobre `2cdf106b`):
- `itens_cotacao` tem `material_id` em toda linha (item sem material do catalogo nao existe, lista "O que ainda NAO existe"), entao duas
  cotacoes de fornecedores diferentes ja se casam pelo material — **sem entidade nova**. A spec dizia que comparar "exige processo de
  cotacao com N fornecedores — entidade nova": isso vale para *agrupar* cotacoes num pedido de cotacao; comparar as que o comprador
  marca nao precisa (decisao reversivel, letra B).
- `GET /api/compras/cotacoes/:id` (`server/routes/compras.js:569`, `cotacaoService.obterCotacao`) ja devolve cabecalho + `itens[]`
  (material_id, codigo, descricao, unidade, quantidade, valor_unitario, codigo_fornecedor) — a tela le dele, sem rota nova.
- `client/src/components/Compras.js:534` `renderCotacoes` (lista sem selecao); rotas `cotacoes/nova` e `cotacoes/editar/:id` em
  `client/src/App.js:423`.
- `HistoricoDePrecos.js` (Etapa 214) mostra o historico por material, uma linha por cotacao/pedido; nao poe cotacoes lado a lado.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Comparar cotacoes lado a lado (selecao na aba, tela de comparacao, menor preco destacado, total por cotacao) | 1h30 | Etapa 214 historico de precos 1,8 h (com rota nova); aqui so tela, sem rota | 1h30 | Etapa 304, `docs/superpowers/plans/2026-12-01-compras-etapa304-comparar-cotacoes.md` | horas.js, grupo "Etapa 304" | 0,7 h | 45min | `9d571180`, `b799ac77`, `63c20ef1`, `22e43391`, `04c8c8d5` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 304=Etapa 304|comparar cotac"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 304", depois do commit de fechamento `04c8c8d5`), arredondada para cima: 45min.
Estimado 1h30, realizado 45min: so tela, sem rota nova; o grosso do tempo foi a suite inteira (que o horas.js nao conta como sessao).
Conclusao para o WhatsApp: `conclusao_2026-12-01_comparar-cotacoes.txt`.
