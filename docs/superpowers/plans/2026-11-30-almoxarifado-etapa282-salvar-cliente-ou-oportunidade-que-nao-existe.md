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
- **Achado de passagem (C564):** o calendário de Atividades abre o editor também para o **lembrete de proposta** (id `lembrete_<n>`) — o
  `onSelectEvent` do `CalendarioAtividades.js:203` abre o editor sempre, e o de `Atividades.js:303` abre também a janela do lembrete; salvar ou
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
- [x] T2 — o conserto nas 6 rotas (`function (err)` + `if (this.changes === 0) return 404`) e o controle positivo — `08697bc0`. Teste novo
  5/5 (era 1/5). Controle positivo: cada uma das 6 guardas sabotada (`=== -1`, uma por vez, por `perl` numa linha contada; cópia de segurança
  no scratchpad, md5 de volta ao pós-conserto) derruba o cenário dela pela asserção do 404 **da rota certa** — 6/6.
- [x] T2b — **divergência do plano:** o `clientesProjetosPortao.api.test.js` [RN-151.04] (portão desligado) passava as 18 rotas duas vezes com a
  mesma oportunidade e atividade; o `DELETE` da primeira volta as apagava e a segunda contava com o "sucesso" sem gravar → 404. O teste passou a
  criar as suas a cada volta (o que ele prova não mudou) — `8b5d2899`. 8/8.
- [x] T3 — Fase 5: um revisor fresco (correção, autorização, "o teste passaria quebrado?"). **1 achado real** — o mesmo T2b, visto na árvore
  antes do commit dele (já resolvido); **0 ruído**. Conferido sem achado: o `db.run` passa pelo `wrapDatabase`
  (`services/sqliteConcurrency.js:170`), que entrega o `this` do driver ao callback (`changes` certo); `id` é `INTEGER PRIMARY KEY` (o `"5"` casa);
  `UPDATE` sem mudança de valor conta a linha (`PUT {}` e o já inativo: 200); nenhum trigger nas três tabelas; a ordem login → portão não mudou
  (403 antes de qualquer 404, sem vazar existência); a criação de cliente com logo faz `PUT` no id recém-criado.
- [x] T4 — fechamento (`fechar-etapa`): novidades (seção, **B1667**, **C564**, **D (282)**, **F (282)**, a **D (138)** e o item 3 do "não cobre"
  da 138 marcados resolvidos), guia (cabeçalho e seção), manual (22.7), a linha "Última atualização" do mapa `specs/modulo-almoxarifado/README.md`
  (como a 280 e a 151, núcleo fora das features). **Sem spec de feature:** o Comercial não tem pasta em `specs/` (clientes, oportunidades e
  atividades nunca ganharam spec; a 138 e a 151 também ficaram no plano, nas novidades e nessa linha do mapa).

## Fase 2 (breve)

Revisão do próprio plano, sem agente (seis linhas iguais, contrato copiado de rotas vizinhas): (1) mensagens literais cobertas; (2) o 400
continua antes (a validação não toca no banco); (3) o último gesto de cada tela: o formulário de cliente fica aberto com o alerta, o
desativar mostra o toast e recarrega; nenhum gesto posterior depende do 200. (4) A criação do cliente com logo faz `POST` → upload → `PUT` com
o id recém-criado: existe, continua 200.

## Próxima tarefa detalhada

**Voltar à fila do almoxarifado: D (278) 2** — o segundo item no automático do mesmo material, com a padrão bloqueada, ainda é recusado depois
de baixar (~1h, motor). Descrição completa, cenário reproduzido, contrato e pontos de atenção na "Próxima tarefa detalhada" do plano da 278
(`docs/superpowers/plans/2026-11-30-almoxarifado-etapa278-entrega-sai-de-e-automatico-com-padrao-bloqueada.md`), repetida no da 280; esta etapa
não tocou em entrega nem em estoque. Estimar antes (skill `estimativa-de-tarefas`).

- **C564 (o lembrete de proposta no calendário de Atividades), se o Comercial for priorizado:** pequeno, só tela (~30-45 min). No
  `CalendarioAtividades.js`, o `onSelectEvent` (`:203`) abre o editor (`setEditingEvent` + `setShowModal(true)`) para todo evento; o de
  `Atividades.js:303` abre, para `tipo === 'lembrete'`, a janela do lembrete (que já tem *Ver proposta* e *Remover Lembrete*). Caminho reversível:
  não abrir o editor quando `event.resource.origem === 'lembrete'` (o id é `lembrete_<n>`; o `proposta_id` vem no recurso). Prova: Jest do
  `CalendarioAtividades` (molde `Atividades.filtroTodos.test.js`, que já faz mock do calendário). **Atenção:** `Atividades.js` é do Comercial,
  onde o Matheus mexe — conferir `git log -- client/src/components/Atividades.js` antes.
- **O que já está pronto e não reabre:** as seis respostas 404 (`server/index.js`, rotas de clientes, oportunidades e atividades) e o teste
  `salvarCadastroQueNaoExiste.api.test.js`.
- **O `OportunidadeForm.js` não está em nenhuma rota** (e chama um `GET /api/oportunidades/:id` que não existe): não é pendência desta etapa,
  só registro — a tela de oportunidades de hoje não edita.

## Verificação (sobre o último conserto, `08697bc0`, e o teste `8b5d2899`; depois só documentos)

- `NODE_OPTIONS=--max-old-space-size=4096 npm run test:api`, sozinho: **NÃO TERMINOU** — o Claude Code o encerrou por **falta de memória na
  máquina** (não é falha da suíte). Até ali: **349 dos 698 arquivos** com placar, **1 falha**, a aceita, de outra frente:
  `listasNotificacoesPortao` (9/1). Entre os que rodaram: `clientesProjetosPortao` **8/0**. Os de `reserva…` em diante não rodaram dentro da
  suíte; `salvarCadastroQueNaoExiste` foi rodado sozinho: **5/0**. **Falta rodar a suíte inteira** com memória livre.
- Rodados à parte: `salvarCadastroQueNaoExiste` 5/0, `clientesProjetosPortao` 8/0, `putParcialMantem` 40/0, `filtrosDoComercial` 10/0.
- `test:validation` **4/0**; `test:safealter` **3/0** (o *ALTER falhou* do log é o cenário de falha do próprio teste); `test:sqlite` **16/0**.
- `test:almoxarifado` **não rodado** (a máquina estava sem memória; a etapa não toca no almoxarifado).
- Client: não mudou (`git diff --stat b9e14e0f HEAD -- client/` vazio) — Jest e build **não rodados** (nada a provar ali).
- Nenhum clique no navegador — **F (282)**.

## Retro (4 números)

- Rodadas de correção até verde: **1** (o teste do portão desligado, T2b).
- Achados: Fase 2 (breve, sem agente) 0; Fase 5 **1 real** (o mesmo T2b, já em correção), **0 ruído**.
- Paralelismo: um tronco só; a revisão da Fase 5 rodou enquanto os testes vizinhos rodavam — 0 incidente.
- Defeito que escapou: (preencher na etapa seguinte).

## Verificacao completada depois do fechamento (30/11/2026, sobre `bb6ba2d6`)

A suite inteira, que tinha parado por falta de memoria, rodou de novo sozinha na maquina:
`npm run test:api` (NODE_OPTIONS=--max-old-space-size=4096): **694/698 arquivos OK** — os 4 que falham sao os aceitos, de outra
pessoa (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`).
`npm run test:almoxarifado`: **44 passou, 0 falhou**. A pendencia de verificacao do F (282) esta paga.
