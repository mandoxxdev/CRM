# Recebido por pedido, solicitação que vira pedido e avisos (Compras)

> **Status:** 🟢 entregue na Etapa 375 (21/12/2026): `10c95178`, `b49797ef`, `df922ffd`, `d20b362d`. **Etapa 378** (21/12/2026, `7677bd7d`, **B1878**, **B1879**): filtro *Falta receber* e o recebido no Excel da lista. **Etapa 380** (21/12/2026, `10626137`, **B1914**): o recebido e a falta de cada item no Excel. Decisões **B1846** a **B1855** de
> `docs/compras-novidades-por-etapa.md`. Plano: `docs/superpowers/plans/2026-12-21-compras-etapa375-recebido-solicitacao-avisos.md`.

## Regras

- **RN-375.01 — recebido.** `GET /compras/pedidos` e `GET /compras/pedidos/:id` devolvem `recebido: { itens, completos, em_parte, pedido, recebido, unidade }`.
  Uma unidade só: a soma. Unidades diferentes: `pedido`, `recebido` e `unidade` nulos, e a tela conta os itens completos (B1846).
- **RN-375.02 — completo por material**, a régua do recebimento; o excesso de um não paga a falta de outro; linha sem material fica fora (B1847).
- **RN-375.03 — solicitação aprovada gera pedido.** `GET /compras/solicitacoes-compra/:id/para-pedido` preenche; `POST /compras/pedidos` com
  `solicitacao_setor_id` grava e liga. Dois ao mesmo tempo: um nasce, o outro é desfeito com 409. Cancelado ou excluído, gera outro (B1848).
- **RN-375.04 — item sem material:** só o nome igual a **um** material ativo vem escolhido; nenhum material é criado (B1849).
- **RN-375.05 — a decisão vale uma vez:** só a pendente se aprova ou rejeita (B1850).
- **RN-379.06 — quem pediu não aprova** (Etapa 379, `3cd3dc74`, B1906). Aprovar recusa o solicitante (403): *"Você fez esta solicitação e não pode
  aprová-la. Peça a outra pessoa do Compras."*; o administrador do sistema aprova a própria. A conferência vai no `UPDATE` (`solicitante_usuario_id IS NOT`);
  a decidida continua com o 409 da RN-375.05. Rejeitar a própria continua. A tela trava **Aprovar** na própria, com a mesma frase.
- **RN-375.06 — aviso no recebimento** (`aviso_aprovacao`), sem bloquear; o pendente só avisa com a aprovação em uso (B1851, B1852).
- **RN-375.07 — pedido de cotação** na comparação, na impressão e na planilha (B1853).
- **RN-375.08 — número da OS:** a leitura do próximo aceita Comercial, Operacional e Compras; o repetido é recusado com o próximo livre (B1854, B1855).
- **RN-378.01 — Falta receber.** `GET /compras/pedidos?falta_receber=1` (só a string `1` liga, como `atrasados`) deixa o pedido com `recebido.completos <
  recebido.itens`, `itens > 0` e status diferente de `cancelado` e `rejeitado` (`faltaReceber` em `server/services/compras/recebidoDoPedido.js`); soma com
  `atrasados`, `status` e `search`. O status `recebido` com falta fica (B1878).
- **RN-378.02 — recebido no Excel.** Colunas *Itens*, *Itens completos* e *Recebido* (`textoDoRecebido`) no fim da exportação, do pedido, repetidas por linha
  de item; sem o resumo, vazias e "-"; a importação não as lê (B1879).
- **RN-380.04 — recebido e falta do item no Excel** (Etapa 380, `10626137`). *Recebido do item* (`quantidade_recebida` da linha) e *Falta do item*
  (`max(0, quantidade − quantidade_recebida)`) depois de *Recebido*, número, unidade de compra, 3 casas; linha sem material e pedido sem item: vazias. É a
  linha gravada, não a soma por material da RN-375.02 (B1914): duas linhas do mesmo material podem mostrar recebidos diferentes. A importação não as lê.

## Checklist

- [x] Recebido na lista e no pedido aberto — `d20b362d`
- [x] Gerar pedido, ligação e pedido na solicitação — `d20b362d`
- [x] Aviso no recebimento — `df922ffd`
- [x] Nome e prazo na comparação — `10c95178`
- [x] Próximo número da OS e repetido — `b49797ef`
- [x] Recebido no Excel da lista (*Itens*, *Itens completos*, *Recebido*) — `7677bd7d` (Etapa 378)
- [x] Caixa *Falta receber* na lista de pedidos — `7677bd7d` (Etapa 378)
- [x] Quem pediu não aprova a própria solicitação (servidor e tela) — `3cd3dc74` (Etapa 379)
- [x] Quanto chegou e quanto falta **de cada item** no Excel — `10626137` (Etapa 380)
- [ ] Aviso na lista de recebimentos já criados — **fora**: ele aparece ao escolher o pedido no *Novo Recebimento*.

## Limites declarados

- Reativar um pedido cancelado depois de a solicitação gerar outro deixa o primeiro sem ligação: vale a do pedido novo.
- A quantidade vem copiada da solicitação; se a unidade é outra, a tela avisa e o comprador acerta.
- O pedido *Enviado* sem ter sido aprovado não avisa: a aprovação não é obrigatória para enviar.
- Status *Recebido* posto à mão, sem entrada no Almoxarifado, continua mostrando 0.
