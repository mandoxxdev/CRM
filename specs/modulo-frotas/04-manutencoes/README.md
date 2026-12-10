# 04 — Manutenções: concluir a manutenção libera o veículo

> Status: 🟢 — **Etapa 14 da Frota** (2026-12-01). Plano: [`2026-12-01-frotas-etapa14-fim-da-manutencao.md`](../../../docs/superpowers/plans/2026-12-01-frotas-etapa14-fim-da-manutencao.md).
> Apresentação: Etapa 14, A9, B111–B113, C31, D20–D22 em [`novidades-por-etapa.md`](../../../docs/frotas/novidades-por-etapa.md).
> A feature 04 não tinha pasta própria (a linha do mapa resumia o CRUD); esta pasta nasce com a Etapa 14.

**O problema.** Lançar a manutenção **em andamento** punha o veículo em `manutencao`, mas concluir, voltar para Planejada, excluir ou
trocar o veículo da manutenção **não o liberava**. Como a saída do portal recusa veículo em `manutencao` (*"Veículo em manutenção. Fale
com o gestor da frota."*), o motorista ficava travado até o gestor trocar o Status à mão. E o criar punha `manutencao` em qualquer
veículo — inclusive `vendido` e `inativo`.

**O que a spec dizia e estava incompleto.** A linha 04 do mapa dizia *"'em andamento' põe o veículo em manutenção"* — verdade, mas só
metade: nada tirava. A Etapa 13 declarou isso no "não cobre".

## Checklist

- [x] **RN-F14.01** sair de em andamento (concluída ou Planejada) devolve o veículo a ativo, se ainda `manutencao` e sem outra em
  andamento, no mesmo `UPDATE` — `75fc4862`
- [x] **RN-F14.02** outra em andamento do mesmo veículo segura — `75fc4862`
- [x] **RN-F14.03** o Status trocado à mão (inativo, vendido, ativo) fica; o `manutencao` posto à mão **não** se distingue (D20) — `75fc4862`
- [x] **RN-F14.04** editar para em andamento põe o veículo em manutenção — `75fc4862`
- [x] **RN-F14.05** só veículo ativo (ou Status vazio) entra; inativo/vendido ficam (antes o criar punha `manutencao`) — `75fc4862`
- [x] **RN-F14.06** excluir a em andamento libera — `75fc4862`
- [x] **RN-F14.07** trocar o veículo de uma em andamento: o antigo libera, o novo entra — `75fc4862`
- [x] **RN-F14.08** editar sem transição não mexe no veículo — `75fc4862`
- [x] **RN-F14.09** `veiculos_alterados` em POST/PUT/DELETE; a tela avisa *"O veículo (placa) voltou para Ativo."* / *"… entrou em
  manutenção."* — `75fc4862` (servidor), `7f945514` (tela)
- [x] **RN-F14.10** coluna **Status** na lista de Manutenções e o select com Planejada / Em andamento / Concluída — `7f945514`
- [x] **RN-F14.11** permissões iguais (Consulta 403); **só o gestor (`gerenciar_veiculos`) libera** — o motorista conclui a que lançou e
  o veículo fica — `75fc4862`, Fase 5 `c36ea96c`. *O plano dizia "o motorista pode liberar ao concluir a sua"; **estava errado**: ele
  desfazia o `manutencao` posto à mão pelo gestor e saía pelo portal (reproduzido na Fase 5).*
- [x] **RN-F14.12** (achado da Fase 2) não liberou porque outra em andamento segura → `veiculos_mantidos` e o aviso *"O veículo (placa)
  continua em manutenção: há outra manutenção em andamento dele."* — `75fc4862`, `7f945514`

- [x] **RN-F14.13** (achado da Fase 5) o formulário aberto antes não reabre a manutenção concluída: 409 *"O status desta manutenção
  mudou enquanto ela estava aberta. Feche, abra de novo e confira."*; excluída no meio, 404 — `c36ea96c`

Testes: `server/tests/api/frotasFimDaManutencao.api.test.js`, `client/src/components/frotas/FrotasEtapa14.test.js`.

## Etapa 327 (2026-12-10) — o status da manutenção conferido ao salvar (D21)

Plano: [`2026-12-10-frotas-etapa327-status-da-manutencao.md`](../../../docs/superpowers/plans/2026-12-10-frotas-etapa327-status-da-manutencao.md).

- [x] **RN-327.01** `POST`: status fora de `agendada`/`em_andamento`/`concluida` (aparados) → 400 *"Status da manutenção inválido. Use
  agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída)."* (`code: STATUS_MANUTENCAO_INVALIDO`), nada gravado; vazio →
  `concluida`; aparado grava o da lista (e o `' em_andamento '` põe o veículo em manutenção, o que antes não fazia) — `c3cf0193`
- [x] **RN-327.02** `PUT` trocando para fora da lista → o mesmo 400, antes de gravar qualquer campo ou mexer no veículo — `c3cf0193`
- [x] **RN-327.03** `PUT` com o status igual ao gravado (aparado) passa mesmo fora da lista (B115); vazio mantém o gravado (antes gravava
  `''`) — `c3cf0193`
- [x] **RN-327.04** trocar o antigo para um da lista grava, com a transição da Etapa 14 — `c3cf0193`
- [x] **RN-327.05** tela: o gravado fora da lista vira opção *"(texto) (fora da lista)"* com o aviso do campo; sem mexer, salvar manda o
  gravado (B116) — `c3cf0193`

Testes: `server/tests/api/frotasStatusDaManutencao.api.test.js` (5), `client/src/components/frotas/FrotasStatusDaManutencao.test.js` (3).

## Fora (declarado)

- ~~O status da manutenção continua texto livre no servidor (valor fora da lista conta como "não em andamento") — D21.~~ **Resolvido na
  Etapa 327** (`c3cf0193`): os três da lista ao criar e ao trocar; o antigo continua editável.
- ~~O portal aberto antes da conclusão mostra o veículo indisponível até o motorista voltar e abrir de novo — D22.~~ **Resolvido na Etapa
  328** (`7adddbca`, feature 13): a Saída relê a lista ao abrir e ao voltar para a tela.
- O `manutencao` posto à mão sai quando o **gestor** conclui a última em andamento — D20.
