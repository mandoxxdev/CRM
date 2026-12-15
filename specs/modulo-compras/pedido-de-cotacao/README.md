# Pedido de cotação (Compras) — versão simples

> **Status:** 🟢 entregue na Etapa 367 (14/12/2026): servidor `9c357cc1`, tela dos pedidos `91127a0b`, aba Cotações e formulário da cotação
> `09feb1fe`; Fase 5 `ce9aab19`. RN-367.01 a 08 com testes (`comprasPedidoCotacao.api.test.js` 13 cenários; `Compras.test.js` 367a–h; `CotacaoForm.test.js`
> 367a–d; `PedidosDeCotacao.test.js` 5; `regrasDoPedidoDeCotacao.test.js` 3). Plano com contratos e mensagens literais:
> `docs/superpowers/plans/2026-12-14-compras-etapa367-pedido-de-cotacao.md`. Decisão: **B150** de `docs/compras-novidades-por-etapa.md`.
> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-14_pedido-de-cotacao.txt` (item 28 da projeção da semana).

## Origem

A **B99** (01/12/2026, Etapa 304) comparou cotações **sem** criar um "processo de cotação" e deixou o agrupamento para quando a compradora
pedisse. Em 14/12/2026 foi decidido fazer a **versão simples, reversível**: um nome e um prazo que agrupam as cotações da mesma compra. O
sistema **não** convida nem envia nada ao fornecedor.

## Regras

- **RN-367.01 — criar:** nome obrigatório (até 120 caracteres), prazo opcional (data), observação opcional; nome repetido (sem caixa) recusado.
- **RN-367.02 — listar:** do mais novo para o mais antigo, com a quantidade de cotações ligadas.
- **RN-367.03 — editar:** as mesmas validações; o próprio nome não conta como repetido.
- **RN-367.04 — excluir:** só sem cotação ligada (409 com a contagem; nada muda). Descartado: desligar as cotações ao excluir (B150 (2)).
- **RN-367.05 — prazo vencido:** prazo antes de hoje (data local) → selo *Prazo vencido*; o próprio dia ainda vale. Só marca.
- **RN-367.06 — ligar a cotação:** na criação e na edição; ausente no `PUT` mantém, `null`/vazio desliga; inexistente ou inválido → 400.
- **RN-367.07 — filtrar:** a lista de cotações filtra por pedido de cotação (junto com busca e status).
- **RN-367.08 — comparar as do pedido:** todas as cotações do pedido na tela Comparar cotações (Etapa 304); menos de 2 → desabilitado;
  mais de 6 → as 6 mais recentes e um aviso (B150 (5)).

## Checklist

- [x] Tabela `pedidos_cotacao`, coluna `cotacoes.pedido_cotacao_id`, rotas `/api/compras/pedidos-cotacao` — `9c357cc1`
- [x] Ligação da cotação (POST/PUT), filtro da lista, leitura com o nome do pedido — `9c357cc1`
- [x] Tela **Pedidos de cotação** (criar, editar, excluir, prazo vencido, ver cotações) — `91127a0b`
- [x] Aba Cotações: filtro, coluna, *Comparar as cotações deste pedido*, botão *Pedidos de cotação*, Excel — `09feb1fe`; pedido fora da lista do select (Fase 5) `ce9aab19`
- [x] Formulário da cotação: campo *Pedido de cotação*, pré-escolhido pela aba filtrada — `09feb1fe`
- [ ] Enviar o pedido ao fornecedor (e-mail, portal) — **fora de propósito**: a versão simples não envia nada (B150).
- [ ] Item novo no menu lateral — **fora de propósito**: o menu (`Layout.js`) não é desta frente; a tela abre pelo botão da aba.

## Limites declarados

- A cotação que **já gerou pedido de compra** não se edita (Etapa 41) — então não entra num pedido de cotação depois, nem sai dele; e o
  pedido de cotação com uma convertida ligada só se exclui depois de excluir o pedido de compra (que libera a cotação) e desligá-la.
- Nome repetido compara sem caixa **só nas letras sem acento** (régua do SQLite): *"Aço"* e *"AÇO"* passam como diferentes. Sem `UNIQUE` no
  banco: dois cliques simultâneos de duas pessoas podem gravar dois nomes iguais (a tela trava o botão enquanto grava).
- Sem FK na coluna nova: uma ligação a um pedido apagado numa corrida rara lê como "sem pedido" e o próximo salvar da cotação a limpa.
