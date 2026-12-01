# Estimativa 01/12/2026 — ultimo preco comprado no pedido e na cotacao

Etapa 308 (Compras; numeracao unificada, continua da 307). Escolhida na Fase 0 entre Almoxarifado, Compras e Frota pelo valor diario: o
comprador digita o preco de cada item em todo pedido e toda cotacao, e hoje nao ve o ultimo preco pago sem sair da tela (o historico da
Etapa 214 mora so no cadastro do material, e so para quem cadastra material). Descartados: mascara de CNPJ no modal do grupo (~30 min,
polimento); validar status da manutencao na Frota (D21, modulo ainda sem uso em producao); D (293) 1 do almoxarifado (fora por pedido do pacote).

Medido antes (Fase 0, sobre `978d8103`):
- `GET /api/compras/materiais/cadastro/:id/historico-precos` (`routes/almoxarifado.js:1224`, `fornecedoresDoMaterial.historicoDePrecos`)
  le pedidos e cotacoes do material, mas esta atras de `portaCompras.leitura` = `exigir(ACOES_DO_CADASTRO)` (so quem cadastra material).
  O formulario do pedido (`routes/compras.js`, `checkModulePermission('compras')`) e acessivel a todo usuario do modulo — precisa de rota
  propria de leitura, no portao do pedido.
- `client/src/components/compras/PedidoCompraForm.js` (1499 linhas, campo `valor-item-<material_id>` :1178) e `CotacaoForm.js` (454 linhas,
  `cotacao-valor-item-<material_id>` :402) ja carregam por fornecedor o codigo do fornecedor (`useCodigosDoFornecedor`, molde do hook novo).
- Status do pedido: `pendente, aprovado, rejeitado, em_analise, enviado, recebido, cancelado` (`schemas.js:60`); o historico da 214 tira
  cancelado e rejeitado — mesma regua.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Ultimo preco comprado abaixo do valor unitario no pedido e na cotacao, botao para usar, aviso de preco fora do comum (mais que o dobro / menos que a metade, mesma unidade) | 1h30 | Etapa 214 historico de precos 1,8 h (rota nova + tela); Etapa 304 0,7 h (so tela) | 1h30 | Etapa 308, `docs/superpowers/plans/2026-12-01-compras-etapa308-ultimo-preco-no-pedido-e-na-cotacao.md` | horas.js, grupo "Etapa 308" | 0,7 h | 45min | `29fa9ae7`, `d5d58267`, `3d6ac9d0`, `71be2347`, `74535f6c`, `40169450`, `21df8032` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 308=Etapa 308|ultimo preco"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 308", depois do commit de fechamento `21df8032`), arredondada para cima: 45min.
Estimado 1h30, realizado 45min: rota de leitura pequena e o molde do codigo do fornecedor para a tela; o grosso do tempo foi a suite inteira
(que o horas.js nao conta como sessao). Conclusao para o WhatsApp: `conclusao_2026-12-01_ultimo-preco-no-pedido-e-na-cotacao.txt`.
