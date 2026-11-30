# Etapa 282 (núcleo/Comercial) — salvar um cliente ou uma oportunidade que não existe passa a avisar

**Data:** 2026-11-30. **Numeração:** a do almoxarifado (as etapas de núcleo a seguem; a anterior é a 281, de Compras).
**Origem:** **D (138)** de `docs/almoxarifado-novidades-por-etapa.md` — *"Salvar um cliente ou uma oportunidade que não existe continua
respondendo sucesso sem gravar nada (como sempre)."* Estimativa: `docs/estimativas/2026-11/estimativa_2026-11-30_salvar-cliente-que-nao-existe.*`
(45min, commit `b9e14e0f`, antes do código).

## Medido antes (Fase 0)

Teste novo `server/tests/api/salvarCadastroQueNaoExiste.api.test.js`, pelo `index.js` de verdade numa pasta vazia (as rotas moram no
`index.js`, que o `testApp.js` **não** carrega — o molde é o `putParcialMantem.api.test.js` da Etapa 138; login e portão reais). Antes do
conserto: **1 passed, 4 failed** — `PUT /api/clientes/999282` → 200 *"Cliente atualizado com sucesso"*; o mesmo em `PUT /api/oportunidades/:id`,
`DELETE /api/clientes/:id` e `PUT /api/atividades/:id`. O 5º cenário (a ordem 400 antes do 404) já passava — é a metade que não pode mudar.

- **Vizinhos do mesmo grupo, mesmo conserto de uma linha** (`this.changes === 0` → 404), incluídos: `DELETE /api/clientes/:id` (desativa),
  `DELETE /api/oportunidades/:id`, `PUT` e `DELETE /api/atividades/:id`.
- **Contatos do cliente:** não há rota de contatos no servidor (`grep "contato" server/index.js` sem `app.`) — nada a incluir.
- **As telas:** `ClienteForm.js:424` e `OportunidadeForm.js:76` mostram `error.response.data.error` num `alert` e ficam no formulário;
  `Clientes.js:62` (desativar) e `Atividades.js:330/344` (calendário) mostram toast de erro fixo. O interceptor de `services/api.js` só trata
  401/403/503: o 404 chega ao `catch` de cada tela. **Nenhuma tela muda.** O `OportunidadeForm` não está em nenhuma rota do `App.js`
  (componente sem uso hoje — o `GET /api/oportunidades/:id` que ele chama também não existe).
- **Achado de passagem (C564):** o calendário de Atividades abre o editor também para o **lembrete de proposta** (id `lembrete_<n>`); salvar ou
  excluir chama `PUT`/`DELETE /api/atividades/lembrete_<n>`, que não acha linha. Antes: *"Atividade atualizada com sucesso!"* e nada mudava;
  agora: *"Erro ao atualizar atividade. Tente novamente."* (o toast fixo da tela). Mais honesto, mas a frase manda tentar de novo o que nunca
  vai dar — o lembrete se edita na proposta.

## Regras (RN) e contrato

| RN | Rota | Inexistente | Existente |
|---|---|---|---|
| RN-282.01 | `PUT /api/clientes/:id` | **404** `{ "error": "Cliente não encontrado" }`, nada gravado | 200 `{ "message": "Cliente atualizado com sucesso" }` (corpo vazio também: só o `updated_at`) |
| RN-282.02 | `PUT /api/oportunidades/:id` | **404** `{ "error": "Oportunidade não encontrada" }` | 200 `{ "message": "Oportunidade atualizada com sucesso" }` |
| RN-282.03 | `DELETE /api/clientes/:id` · `DELETE /api/oportunidades/:id` | **404** com as mesmas frases | 200 *"Cliente desativado com sucesso"* (inclusive o já inativo: a linha existe) · *"Oportunidade excluída com sucesso"* |
| RN-282.04 | `PUT` · `DELETE /api/atividades/:id` | **404** `{ "error": "Atividade não encontrada" }` | 200 *"Atividade atualizada com sucesso"* · *"Atividade excluída com sucesso"* |
| RN-282.05 | `PUT` de cliente/oportunidade | o obrigatório vazio (400 *"Razão social é obrigatória"* / *"Título é obrigatório"*, Etapa 138) vem **antes** do 404 | — |

As frases são as que o `GET /api/clientes/:id` e o `PUT /api/operacional/atividades-colaboradores/:id` já usam. Sem ler antes: o 404 sai do
`this.changes` do próprio comando (sem janela entre conferir e gravar).

## Tasks (um tronco só, sem galho)

- [x] T1 — teste vermelho medido (acima).
- [ ] T2 — o conserto nas 6 rotas (`function (err)` + `if (this.changes === 0) return 404`) e o controle positivo.
- [ ] T3 — Fase 5 (revisão adversarial).
- [ ] T4 — fechamento (`fechar-etapa`).

## Fase 2 (breve)

Revisão do próprio plano, sem agente (seis linhas iguais, contrato copiado de rotas vizinhas): (1) mensagens literais cobertas; (2) o 400
continua antes (a validação não toca no banco); (3) o último gesto de cada tela: o formulário de cliente fica aberto com o alerta, o
desativar mostra o toast e recarrega; nenhum gesto posterior depende do 200. (4) A criação do cliente com logo faz `POST` → upload → `PUT` com
o id recém-criado: existe, continua 200.
