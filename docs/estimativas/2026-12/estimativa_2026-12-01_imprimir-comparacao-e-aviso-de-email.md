# Estimativa 01/12/2026 — imprimir a comparacao de cotacoes e aviso de e-mail no fornecedor

Etapa 306 (Compras; numeracao unificada, continua da 305). Os dois candidatos sem resposta de negocio que a "proxima tarefa detalhada"
do plano da 305 nomeou; cada um sozinho fica abaixo de 1h, entao vao juntos.

Medido antes (Fase 0, sobre `8f0f896a`):
- Item 1: `client/src/components/compras/CompararCotacoes.js` (209 linhas) ja desenha a tabela inteira a partir de `montarComparacao`.
  O PDF do pedido de compra e gerado no servidor (`GET /api/compras/pedidos/:id/documento.pdf`, template HTML em
  `pedidoDocumentoHtml.js` + Puppeteer) — a comparacao, ao contrario, e montada na tela (`montarComparacao` mora no client); levar
  para o servidor duplicaria a regra do destaque. O molde de impressao de tela que ja existe e o de Frota → Relatorios
  (`FrotasRelatorios.js` `window.print()` + `@media print` em `Frotas.css`). So tela, nenhuma rota.
- Item 2: `FornecedorFicha.js` tem o campo `fornecedor-email` (`type="email"`, mas o `<form>` e `noValidate`: o navegador nao confere
  nada) e o molde do aviso de CNPJ da 305 (`role="status"`, classe `.fornecedor-aviso-cnpj`). O servidor nao valida formato
  (`schemas.js:280`, "sem `.email()`" de proposito) — o aviso continua so na tela. Nenhum helper de e-mail no client.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Imprimir a comparacao de cotacoes (botao, folha limpa deitada, data da impressao) | 45min | Etapa 305 Excel (0,2 h + fechamento) | 45min | Etapa 306, `docs/superpowers/plans/2026-12-01-compras-etapa306-imprimir-comparacao-e-aviso-email.md` | horas.js, grupo "Imprimir" | 0,2 h | 30min | `d946ced2`, `9bc078a3` (plano `6324fc64`, fechamento `4f0c7aec`, rateados) |
| 2 | Aviso de e-mail com formato errado na ficha do fornecedor (so aviso) | 45min | Etapa 305 aviso de CNPJ (0,1 h + fechamento) | 45min | idem | horas.js, grupo "Email" | 0,2 h | 30min | `15be1446` (fechamento `4f0c7aec`, rateado) |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Imprimir=Etapa 306.*(imprim|impress)|imprimir a comparacao;Email=Etapa 306.*(e-mail|email)|aviso de e-mail"`

## Fechamento (01/12/2026)

Execucao medida pelo horas.js depois do commit de fechamento `4f0c7aec`: Imprimir 0,2 h, Email 0,2 h (o plano, a Fase 5 e o fechamento
rateados). Arredondado para cima no minimo de 30min por tarefa: 30min + 30min = 1h. Estimado 1h30: como na 305, o grosso do tempo foram as
suites da tela, as sabotagens e a prova da folha no navegador, que rodaram dentro das sessoes curtas medidas entre commits.
Conclusao para o WhatsApp: `conclusao_2026-12-01_imprimir-comparacao-e-aviso-de-email.txt`.
