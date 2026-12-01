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

## Fora (declarado)

- O status da manutenção continua texto livre no servidor (valor fora da lista conta como "não em andamento") — D21.
- O portal aberto antes da conclusão mostra o veículo indisponível até o motorista voltar e abrir de novo — D22.
- O `manutencao` posto à mão sai quando o **gestor** conclui a última em andamento — D20.
