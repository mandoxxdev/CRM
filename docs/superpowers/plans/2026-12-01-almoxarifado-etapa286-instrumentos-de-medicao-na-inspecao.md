# Etapa 286 — Instrumentos de medição na inspeção: a situação do instrumento e a restrição da manutenção (B1146)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_instrumentos-de-medicao-na-inspecao.md` (1h15), commit `c8f251cc`. Item 13 da
> lista de 30/11 (`docs/estimativas/2026-11/andamento_2026-11-30_proximos-passos.txt`, 2h a 3h, "medir antes"). Features
> `specs/modulo-almoxarifado/09-inspecao-qualidade` e `specs/modulo-almoxarifado/16-ferramentas-calibracao` (o "falta para 🟢" da 16).
> **Fatia visível:** no formulário de decisão da inspeção (*Inspeções → Decidir*, bloco *Medidas do plano*), o seletor de instrumento mostra o
> perdido, o avariado, o em manutenção e o bloqueado desabilitados com o motivo; o instrumento em uso com restrição mostra a restrição ao ser
> escolhido.

## Fase 0 — medido (sobre `e2cde317`)

- **A ligação instrumento → medição já existe desde a Etapa 27** (`inspectionService.resolverMedidas`, `server/services/almoxarifado/
  inspectionService.js:107-135`): `ferramenta_id` opcional (B61); inexistente ou inativa → 404 *"Ferramenta não encontrada"*; desde a 177
  (Fase 5, B1146) `BAIXADA` → 400 *"Ferramenta baixada não pode ser usada em medição (⟨nome⟩)"*; `exige_calibracao` sem `calibracaoVigente`
  → 400 *"Ferramenta com calibração vencida ou sem calibração registrada (⟨nome⟩)"*. Tudo **antes** do claim de saldo (a validação inteira
  roda antes da Fase 1 de `decidirInspecao`). As medidas congelam `ferramenta_id` e `ferramenta_nome`.
- **A tela** (`client/src/components/almoxarifado/InspecoesAlmoxarifado.js:598-613`) busca `GET /almoxarifado/ferramentas` só quando o material
  tem plano; desabilita a vencida (*"(calibração vencida)"*) e a baixada (*"(baixada — não mede)"*). A lista traz `status` e, desde a 187,
  `restricao` (`{ manutencao_id, observacoes, data_fim }` ou `null`) **para todos os perfis** (lista branca da rota, `extended.js:1745`).
- **O que falta de verdade:** (1) **B1146** — `PERDIDA`, `AVARIADA`, `EM_MANUTENCAO` e `BLOQUEADA` ainda medem (pergunta à empresa sem
  resposta desde 22/10); (2) **D (187)** "a inspeção não avisa a restrição".
- **Spec errada:** o checklist da 16 (`- [ ] Integração com inspeção … fora de escopo declarado (design D11): feature 09 não tem plano de
  inspeção com medidas ainda`) **está errado desde a Etapa 27** — a spec 09 (linha 201 e "Dependências") já registra a ligação feita. Corrigir
  dizendo.
- **Cadastro:** o instrumento é patrimônio do almoxarifado (`ferramentas_almoxarifado`, ação `gerenciar_ferramentas`) — configuração física, não
  cadastro de compras. Esta etapa **não** cria cadastro nem rota de gravação.
- **Fixtures do client** (`InspecoesAlmoxarifado.test.js:58-60`) não trazem `status` → a regra da tela tem de ser por **lista de status que não
  medem** (status ausente mede), não por lista dos que medem.

## Decisões (letra B)

- **B1676** — *responde a B1146 pelo caminho reversível:* instrumento **Perdido, Avariado, Em manutenção ou Bloqueado** deixa de medir, como o
  Baixado. Por quê: a medida fica **congelada** na inspeção como prova (RN-05 da 27) — uma medida aceita com instrumento avariado não se
  desfaz; uma recusa se desfaz com uma linha. E o inspetor não fica preso: troca o instrumento ou registra *"— sem instrumento —"* (o campo
  é opcional, B61). **Descartado:** (a) manter medindo (o furo que a B1146 declarou); (b) só avisar sem recusar (a medida com instrumento
  avariado ficaria gravada como prova). **Reversível:** tirar o status da lista no servidor e na tela.
- **B1677** — **Emprestado mede.** O inspetor pode estar com o instrumento emprestado para ele; a inspeção não sabe quem o tem. **Descartado:**
  recusar o emprestado (travaria o uso normal: o instrumento sai do armário por empréstimo).
- **B1678** — **a restrição da manutenção avisa, não recusa** (como no Emprestar, Etapa 187): *"em uso com restrição"* é instrumento em
  condição de uso. **Descartado:** recusar (a restrição é texto livre — "não usar acima de 100 mm" — e só quem mede sabe se ela se aplica).
- **B1679** — a recusa do servidor **recarrega a lista de instrumentos** da janela, para o instrumento que mudou de situação enquanto a janela
  estava aberta aparecer com o motivo. **Descartado:** só o aviso (o inspetor veria o instrumento ainda oferecido, sem saber por quê).

## Regras de negócio

- **RN-286.01** — instrumento com status `PERDIDA`, `AVARIADA`, `EM_MANUTENCAO` ou `BLOQUEADA` não mede, mesmo com calibração vigente:
  400 com a literal da tabela abaixo, **antes** do claim de saldo (item mantém `quantidade_em_inspecao`; zero inspeção; zero medida). Vale
  pelo serviço e pela rota `POST /api/almoxarifado/recebimentos/itens/:id/inspecionar`.
- **RN-286.02** — `BAIXADA` continua com a literal de antes (*"Ferramenta baixada não pode ser usada em medição (⟨nome⟩)"*).
- **RN-286.03** — `DISPONIVEL` e `EMPRESTADA` medem (com calibração vigente quando exigida): 201, a medida grava `ferramenta_id`.
- **RN-286.04** — a situação é conferida **antes** da calibração: instrumento perdido **e** vencido recebe a frase da situação.
- **RN-286.05** — o ato não é parcial: três medidas, a segunda com instrumento avariado → 400, zero medida, zero inspeção.
- **RN-286.06** — tela: no seletor, o instrumento perdido, avariado, em manutenção, bloqueado ou baixado aparece **desabilitado** com o
  sufixo literal *" (perdida — não mede)"*, *" (avariada — não mede)"*, *" (em manutenção — não mede)"*, *" (bloqueada — não mede)"*,
  *" (baixada — não mede)"*; a situação vence o rótulo de calibração vencida (não aparecem os dois). Status ausente ou `DISPONIVEL`/`EMPRESTADA`
  aparece como antes.
- **RN-286.07** — tela: o instrumento com `restricao` (e que mede) aparece com o sufixo *" (uso com restrição)"*; ao escolhê-lo, abaixo da
  linha aparece *"Este instrumento voltou da manutenção em uso com restrição: ⟨observações⟩. Confira antes de medir."* (sem ponto a mais quando
  a observação já termina em `.`, `!`, `?` ou `…` — a régua do Emprestar). Não bloqueia: o Salvar envia normalmente com o `ferramenta_id`.
  Restrição sem observação: *"Este instrumento voltou da manutenção em uso com restrição. Confira antes de medir."*
- **RN-286.08** — tela: quando o Salvar é recusado com uma frase que contém *"não pode ser usada em medição"*, *"calibração vencida ou sem
  calibração registrada"* ou é *"Ferramenta não encontrada"* (404: instrumento desativado com a janela aberta — **Fase 2, achado 1**), o toast
  mostra a frase do servidor (como antes) **e** a lista de instrumentos é buscada de novo (só se a mesma janela continua aberta); os valores
  digitados ficam. **Fase 2, achado 2:** depois da recarga, a linha cujo instrumento escolhido sumiu da lista ou passou a não medir (situação
  da RN-286.06 ou calibração vencida) volta para *"— sem instrumento —"* — sem isso o select mostrava *"sem instrumento"* com o id ainda no
  estado (404 de novo) ou o instrumento recusado continuava escolhido (400 de novo). Os outros instrumentos escolhidos ficam.
- **Status ausente ou desconhecido** (servidor: coluna com padrão `DISPONIVEL`; tela: fixture sem `status`) **mede** — a lista é dos que
  **não** medem, nos dois lados (Fase 2, Q1).

### Contrato (sem rota nova; muda só a recusa de `POST /recebimentos/itens/:id/inspecionar`)

| Status do instrumento | Resposta | Mensagem literal |
|---|---|---|
| `PERDIDA` | 400 | `Ferramenta perdida não pode ser usada em medição (⟨nome⟩)` |
| `AVARIADA` | 400 | `Ferramenta avariada não pode ser usada em medição (⟨nome⟩)` |
| `EM_MANUTENCAO` | 400 | `Ferramenta em manutenção não pode ser usada em medição (⟨nome⟩)` |
| `BLOQUEADA` | 400 | `Ferramenta bloqueada não pode ser usada em medição (⟨nome⟩)` |
| `BAIXADA` | 400 | `Ferramenta baixada não pode ser usada em medição (⟨nome⟩)` (sem mudança) |
| `DISPONIVEL`, `EMPRESTADA` | segue para a calibração | (sem mudança) |
| inexistente ou inativo | 404 | `Ferramenta não encontrada` (sem mudança; a tela passa a recarregar a lista, RN-286.08) |

A lista mora num lugar só no servidor: `STATUS_QUE_NAO_MEDE` em `toolStateMachine.js` (status → rótulo); a tela tem a sua cópia (o client não
importa do servidor), ancorada pelos testes de cada lado com as mesmas cinco frases.

## Limites declarados (letra D (286))

- **Fase 2, achado 3:** a restrição mostrada é a da última manutenção concluída com condição, qualquer que seja o status de hoje — na
  baixa revertida, o aviso mostra o motivo da baixa como se fosse restrição (o mesmo defeito herdado da D (187) no selo da lista).
- **Fase 2, achado 5:** a situação é conferida antes do claim e fora de trava: um instrumento marcado avariado entre a conferência e a
  gravação ainda grava a medida (a mesma janela que a baixada já tinha).

## Fluxo até o último gesto (para a Fase 2)

Inspeções → *Decidir* no item retido → bloco *Medidas do plano* (só com plano) → escolhe instrumento → digita valor → *Salvar* → 201 (toast,
janela fecha, pendentes recarregam) **ou** 400 (toast com a frase, lista de instrumentos recarregada, valores mantidos) → troca para outro
instrumento ou *"— sem instrumento —"* → *Salvar* → 201. Depois: aba *Histórico* mostra o nome congelado do instrumento (sem mudança). A NC
aberta pela reprovação, a liberação e a devolução não leem o instrumento (medido: `ferramenta_id` só aparece em `resolverMedidas`, no `INSERT`
das medidas e na leitura do histórico).

## Tasks

- **T1 (tronco) — servidor.** `STATUS_QUE_NAO_MEDE` em `toolStateMachine.js`; `resolverMedidas` troca o `if BAIXADA` pela lista. Testes em
  `server/tests/api/medidasInspecao.api.test.js`: (10c) muda (perdido agora recusa — o teste antigo afirmava o furo declarado); novos
  `[RN-286.01]` (os quatro status, pelo serviço, literal + item retido + zero inspeção), `[RN-286.01 rota]` (um status pela rota HTTP),
  `[RN-286.03]` (emprestado mede), `[RN-286.04]` (perdido e vencido → frase da situação), `[RN-286.05]` (ato não parcial). Controle positivo:
  sabotar a lista (tirar `AVARIADA`) e a posição (conferir a calibração antes da situação).
- **T2 (galho, contra o contrato acima) — tela.** Rótulos e desabilitado por status, restrição no rótulo e no aviso, recarga na recusa.
  Testes em `InspecoesAlmoxarifado.test.js`: (5b) muda (perdido agora desabilitado); novos `[RN-286.06]`, `[RN-286.07]` (aviso + envio com o
  `ferramenta_id`; sem ponto a mais; sem observação), `[RN-286.08]` (recusa → segundo GET de ferramentas, valor mantido). Controle positivo.
- **T3 — fio entre os lados:** o cenário de rota da T1 (a literal no corpo HTTP) e o T2 contra a mesma literal copiada à mão. **Não é teste de
  integração** (Fase 2, achado 4): o client mocka o axios; as duas listas só andam juntas pelas mesmas frases nos testes de cada lado.
- **T4 — fechamento** (`fechar-etapa`): novidades (B1676–B1679, B1146 respondida pelo caminho reversível), spec 16 (checklist corrigido, status),
  spec 09, mapa, guia, manual, este plano.

## Estado
