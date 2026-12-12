# Almoxarifado — Etapa 340: relatório "Movimentações por motivo" (feature 01, item aberto dos motivos)

> Fonte: mapa `specs/modulo-almoxarifado/README.md` (regra 3 do "como escolher a próxima etapa": Compras e Frota sem pendência
> que não dependa de resposta; fila de estimativas vazia). Feature 01 (🟡), checklist dos motivos da Etapa 66
> (`specs/modulo-almoxarifado/01-cadastros-materiais/README.md`, linha *"indicador/gráfico 'movimentações por motivo' — o mínimo foi a
> coluna e o filtro"*). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-12_movimentacoes-por-motivo.md` (`066860ec`, 1h).
> Letra B: **B1716** e **B1717**; limitação **D (340)** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **O que já existe.** O motivo do cadastro (`motivos_movimentacao_almoxarifado`, Etapa 66) é gravado em
  `movimentacoes_almoxarifado.motivo_id` pelo motor (`stockService.registrarMovimentacao`, `INSERT` com `motivo_id`), pela v2
  (`POST /movimentacoes/v2`) e pela `/transferencias`. O cadastro serve aos tipos da rota genérica (`TIPOS_MOVIMENTO_ROTA`: entradas
  manuais, saídas de produção/montagem/assistência, transferência, ajustes, perda, retrabalho…). O estorno **não** herda o `motivo_id`
  (provado em `motivosMovimentacaoIntegracao` (8)) e a original estornada fica `cancelado = 1`.
- **Relatórios por motivo hoje:** `ajustes-por-motivo` (Etapa 67 — só o grupo AJUSTE) e `perdas-por-motivo` (Etapa 129 — só PERDA e
  PERDA_TERCEIRO, com valor). O *Histórico de movimentações* filtra por motivo, linha a linha (500 linhas). **Nenhum relatório agrupa
  os outros tipos** (saídas, entradas manuais, transferências, retrabalho) por motivo — é o item aberto da spec 01.
  *A linha da spec 01 dizia "o mínimo foi a coluna e o filtro" e estava incompleta desde a Etapa 67/129 (ajustes e perdas já tinham
  relatório por motivo); corrigida no fechamento.*
- **A tela não muda.** `client/src/pages/almoxarifado/Relatorios*` monta a lista, o formulário (inclusive o `select` com `opcoes_url`) e
  o Exportar a partir de `GET /api/almoxarifado/relatorios` (registro `reportRegistry.js`). Um relatório novo no registro aparece sozinho.
- **Testes afetados:** `relatoriosRegistro.api.test.js` conta **26** chaves em quatro lugares (passa a 27) e a varredura das colunas
  precisa da coluna montada em JS (`tipo_nome`) em `COLUNAS_MONTADAS_EM_JS`.

## Decisões

- **B1716 — só os lançamentos com motivo do cadastro.** O relatório agrupa por motivo **do cadastro**; o lançamento sem `motivo_id`
  (texto livre, requisição, recebimento, inventário…) **não entra**. **Descartado:** o balde "Sem motivo do cadastro" dos irmãos
  (Ajustes/Perdas por motivo) — aqui ele juntaria toda saída de requisição e toda entrada de nota, afogando os motivos; quem quer o texto
  livre tem o Histórico. Reversível: um `CASE` a mais, como nos irmãos.
- **B1717 — material de cliente fora, inativado conta**, como `ajustes-por-motivo` e `perdas-por-motivo`: assim a linha de Ajuste de um
  motivo bate com a linha *Cadastro* do mesmo motivo em *Ajustes por motivo*. **Descartado:** contar o material de cliente (quebraria a
  paridade com os irmãos; o Histórico inclui). Reversível: tirar uma condição do `WHERE`.
- **Sem gate** (`acao: null`), como *Ajustes por motivo* e o *Histórico*, que já mostram os mesmos lançamentos a qualquer perfil. Sem
  valor em dinheiro (o valor das perdas fica no relatório próprio, com gate).

## Regras (RN-340.xx)

- **RN-340.01** — Conta os lançamentos do livro com `motivo_id` preenchido, não estornados (`cancelado = 0`), tipo diferente de `ESTORNO`;
  **uma linha por motivo × tipo**, com *Lançamentos* (quantos), *Materiais* (distintos) e *Último em* (o mais recente).
- **RN-340.02** — O motivo aparece pelo nome **atual** do cadastro (renomear junta as linhas antigas), com *" (desativado)"* quando
  desativado e *"Motivo #id"* quando a linha do cadastro não existe.
- **RN-340.03** — Lançamento sem motivo do cadastro não entra (B1716).
- **RN-340.04** — Material de cliente fora; material inativado conta (B1717).
- **RN-340.05** — Filtros: *Data início*/*Data fim* (dia de Brasília, a régua dos irmãos), *Motivo (cadastro)* (lista com os
  desativados) e *Material*. `motivo_id` e `material_id` inválidos → **400** com a literal
  `Parâmetro "motivo_id" deve ser um número inteiro positivo` / `Parâmetro "material_id" deve ser um número inteiro positivo`; vazio = sem
  filtro.
- **RN-340.06** — Qualquer perfil vê e exporta (sem gate); a planilha tem exatamente as colunas do registro.
- **RN-340.07** — Ordem: mais lançamentos primeiro, depois o motivo, depois o código do tipo. A coluna *Tipo* traz o nome
  (`nomeDoTipo`, a lista única das telas) e *Código do tipo* o código.
- **RN-340.08** — Paridade: para um motivo, a soma das linhas de Ajuste (AJUSTE_POSITIVO/NEGATIVO/AJUSTE) é igual a *Ajustes* da linha
  *Cadastro* do mesmo motivo em *Ajustes por motivo*; a linha PERDA é igual a *Lançamentos* de *Perdas por motivo*.

## Contrato (congelado)

`GET /api/almoxarifado/relatorios/movimentacoes-por-motivo?data_inicio&data_fim&motivo_id&material_id` (e `/export`, XLSX)

- **200** `[{ motivo_id, motivo, tipo_nome, tipo, lancamentos, materiais, ultimo_em }]` (números como `Number`).
- **400** `{ error: 'Parâmetro "motivo_id" deve ser um número inteiro positivo' }` / idem `material_id`.
- Registro: `titulo 'Movimentações por motivo'`, `categoria 'Movimentações'`, `acao null`, `exportavel true`, `limite null`, params
  `data_inicio`(date) `data_fim`(date) `motivo_id`(select, `opcoes_url '/almoxarifado/motivos-movimentacao?todos=1'`, `exemplo 1`)
  `material_id`(number); colunas Motivo (id), Motivo, Tipo, Código do tipo, Lançamentos, Materiais, Último em.

## Tasks (todas `tronco`, sequenciais — uma pessoa, sem paralelismo)

- [x] **T1** — teste `server/tests/api/relatorioMovimentacoesPorMotivo.api.test.js` (vermelho), com um cenário **pela rota** (v2 +
  `/cancelar` + o relatório e os dois irmãos — a integração).
- [x] **T2** — `reportService.relatorioMovimentacoesPorMotivo` + registro + dispatcher; contagem 26 → 27 e `COLUNAS_MONTADAS_EM_JS`
  em `relatoriosRegistro`. Controle positivo por sabotagem (perl, cópia, md5).
- [x] **T3** — suítes (`test:api`, `test:almoxarifado`); a tela não muda (sem Jest/build).
- [x] **T4** — fechamento: novidades (B1716, B1717, D (340)), spec 01 e 21, mapa, guia, manual, este plano.

## Execução (12/12/2026)

- [x] **T1** — `server/tests/api/relatorioMovimentacoesPorMotivo.api.test.js` (8 cenários): vermelho medido antes do código (**0/8**, 404 *"Relatório
  não encontrado"* e *"chave … nao declarada"*). O cenário RN-340.08 entra **pela rota** (cadastro do motivo, v2 com `motivo_id`, `/cancelar`) e
  compara com `ajustes-por-motivo` e `perdas-por-motivo`. — `03e35692`.
- [x] **T2** — `reportService.relatorioMovimentacoesPorMotivo` (+ `idDoFiltro`), registro, dispatcher; `relatoriosRegistro` 26 → 27 e
  `tipo_nome` em `COLUNAS_MONTADAS_EM_JS` (20/0). **8/8** verde. — `03e35692`.
  **Controle positivo** (perl com âncora contada, cópia no scratchpad, md5 antes/depois, restaurado ao md5 pós-código a cada uma): oito
  sabotagens, todas vermelhas pela asserção certa — sem `tipo <> 'ESTORNO'` (RN-340.01/03, a linha *Estorno*); sem `cancelado = 0` (RN-340.01/03 e
  a integração: PERDA 2 ≠ 1); sem `motivo_id IS NOT NULL` (RN-340.03: linha `motivo null`; integração: a ENTRADA entrou); sem o filtro do material
  de cliente (RN-340.04: 2 ≠ 1); filtro `motivo_id` desligado (RN-340.04, .05, .06); sem *" (desativado)"* (RN-340.02); e a ordem sem
  `lancamentos DESC` (RN-340.02). **Divergência:** a primeira versão do cenário RN-340.02 não segurava a ordem por lançamentos (todas as linhas com
  1) — a sabotagem da ordem teria passado; o cenário ganhou uma segunda perda antes de rodar as sabotagens. A primeira tentativa de sabotar a ordem
  abortou pela âncora (a âncora de duas linhas contou 2 no `grep -cF`) e foi refeita com âncora de uma linha.
- [x] **T3** — suítes: ver "Verificação" abaixo. A tela não mudou (a lista e o formulário vêm do registro) — Jest e build não rodados.
- [x] **T4** — fechamento: novidades (seção Etapa 340, **B1716**, **B1717**, **D (340)**, **F (340)**, topo e "Onde estamos"), spec 01 (o item
  dos motivos, **que estava incompleto** — dito na própria linha), spec 21 (seção Etapa 340), mapa (linhas 01 e 21, cabeçalho), guia (topo e
  seção com roteiro), manual (21d *Movimentações por motivo*, 6.4b *Onde contar*, a lista do dia de Brasília), este plano.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar
sem subagentes; as revisões foram minhas: a releitura do contrato contra a tela (`RelatoriosAlmoxarifado` monta `select` com `opcoes_url`,
*"Todos"* e *"(desativado)"*) e o traçado do último gesto (cadastrar → movimentar → estornar → relatório e os dois irmãos), que é o cenário
RN-340.08.

## Verificação

- `cd server && npm run test:api` (12/12/2026, depois do código): **750/752 arquivos OK**; os 2 que falham são os de Propostas que já falhavam antes
  (`propostaBilingueTemplate`: BI-T01, o hash do pt-BR; `propostaPdfExigeLogin`: a lista de rotas abertas) — não tocados por esta etapa.
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `relatorioMovimentacoesPorMotivo.api.test.js` **8/8**; `relatoriosRegistro.api.test.js` **20/0**.
- Client (Jest e build): **não rodados** — nenhum arquivo do client mudou.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (nada de validação, ALTER ou SQLite mudou; o pedido desta etapa lista só as duas suítes acima).

## Retro (4 números)

- Rodadas de correção até verde: 0 (o código passou na primeira rodada depois do vermelho; uma correção no **teste**, a ordem — acima).
- Achados de revisão: 1 real (o cenário que não segurava a ordem), 0 ruído.
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa).

## Próxima tarefa detalhada

O mapa do almoxarifado continua sem pendência grande que não dependa de resposta. As candidatas medidas nesta Fase 0, em ordem de valor:

1. **Feature 05 — C566** (*"a janela de entrega do detalhe ainda soma os dois itens do mesmo material"*, spec 05, seção da Etapa 283): conferir
   primeiro se as Etapas 284-292 já resolveram (a spec marca outras C como resolvidas depois) — medir no `RequisicaoDetalhe` (`maxEntregaNaTela`)
   antes de prometer. Motor/tela, ~1h15.
2. **Feature 01 — o motivo do cadastro na movimentação rápida da tela de Materiais** (`POST /movimentacoes`, v1; checklist dos motivos: *"motivo do
   cadastro na v1 … continuam texto fixo"*): a v1 não aceita `motivo_id`; o relatório desta etapa só conta o que passa pela Nova Movimentação.
   Contrato a consumir: `GET /api/almoxarifado/motivos-movimentacao?tipo=<TIPO>` (lista ativa por tipo) e o `motivo_id` que o motor
   (`registrarMovimentacao`) já valida (mensagens em manual 6.4b). Ponto de atenção: a v1 tem tipos próprios — confira se o tipo da v1 casa
   exato com os tipos do cadastro (D8 da Etapa 66: `AJUSTE` não casa com `AJUSTE_POSITIVO`). Tela + rota, ~1h.
3. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 (BOM/OP) — não escolher.

Nada desta etapa precisa ser reaberto: o relatório é só leitura e o registro já está na contagem (27).
