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

- [x] **Estimativa** — `c8f251cc` (1h15; a lista de 30/11 dizia 2h a 3h — a ligação já existia, ver Fase 0).
- [x] **Fase 2** — revisor fresco, 5 achados, todos aceitos: (1) o 404 *"Ferramenta não encontrada"* (instrumento desativado com a janela aberta)
  fora da recarga → entrou na RN-286.08; (2) a seleção sobrevivia à recarga (o select mostrava *"sem instrumento"* com o id no estado, ou o recusado
  seguia escolhido) → a recarga limpa a linha; (3) a restrição da baixa revertida → D (286) 1; (4) T3 não é integração → renomeado; (5) a
  situação conferida fora de trava → D (286) 2. Q2, Q3 sem problema; Q4: QUALIDADE recebe `status` e `restricao` pela lista branca da rota.
- [x] **T1 (tronco, servidor)** — `c4a3facd`. `medidasInspecao.api.test.js` 30/30. Controle positivo: tirar `AVARIADA` da lista derruba (10c) e
  (10d); conferir a calibração antes da situação derruba (10f). (10g) (ato não parcial) **não foi sabotado**: pela leitura, a validação inteira
  roda antes de qualquer gravação desde a 27 (o defeito parece inalcançável por este caminho); o cenário fica como guarda, sem prova de que sabe falhar.
- [x] **T2 (galho, tela)** — `3f259dae` (com o plano). `InspecoesAlmoxarifado.test.js` 54/54. Seis sabotagens, cada uma derrubando o cenário certo
  (lista sem `AVARIADA` → (5b)/(5d); sem rótulo de restrição → (5c); sem o 404 na recarga → (5e); sem limpar a seleção → (5d) e, depois de
  reforçado com a asserção do payload, (5e) — **antes do reforço o (5e) passava com a seleção presa**, porque o select sem a opção mostra vazio
  de qualquer jeito; a vencida vencendo a situação → (5b); sem o aviso → (5c)).
- [x] **T3** — a literal do servidor pela rota ((10d)) e a mesma frase no toast ((5d)), copiada à mão (não é integração; Fase 2, achado 4).
- [x] **Fase 5** — revisor fresco com sondas executadas: **nenhum defeito de comportamento** no servidor nem na tela (QUALIDADE e usuário sem
  perfil recebem `status`/`restricao`; a ordem e o antes-do-claim conferidos; `ferramenta_id` em texto recusado igual; a recarga atrasada
  não pousa na janela nova). **Achado real, de teste:** quatro sabotagens da tela passavam os 54 cenários — (A) sem a guarda `aberturaRef` na
  recarga, (B) a frase de calibração fora da recarga, (C) a limpeza só por situação (o vencido continuava escolhido), (D) o aviso de restrição
  em instrumento que não mede. A afirmação de T2 acima ("cada sabotagem derrubando o cenário certo") **valia para as seis feitas, não para a
  regra inteira**. Novos (5f) (calibração vencida: recarga e payload sem o instrumento) e (5g) (recarga atrasada de janela fechada) e o fim do
  (5c) (instrumento que não mede, escolhido à força, sem aviso): **56/56**, e as quatro sabotagens agora caem — A → (5g), B e C → (5f), D → (5c).
  Ruído: zero. Também medido (baixo, por desenho): status desconhecido/sujo no banco (`EM_CALIBRACAO`, minúsculo, espaço) mede — inalcançável
  pela API (todas as transições usam as constantes; o schema de edição não aceita `status`).

## Retro

- Rodadas de correção até verde: 1 (o reforço da Fase 5, só teste).
- Achados: Fase 2 — 5 reais, 0 ruído; Fase 5 — 1 real (4 lacunas de teste), 0 ruído.
- Paralelismo: nenhum galho paralelo de fato (T2 rodou depois de T1, contra o contrato); sem retrabalho.
- Defeito que escapou: preencher na etapa seguinte.

## Próxima tarefa detalhada — C569 (do plano da 285, sem mudança)

A 286 não tocou a entrega; a próxima continua a do fim de
`docs/superpowers/plans/2026-12-01-almoxarifado-etapa285-entrega-dois-itens-mesmo-material.md` ("Próxima tarefa detalhada — C569: o número junto
da janela pela própria prévia da entrega"): extrair da entrega (`requisitionService`, o que monta `origemPorItem`, `origemGuardada` e
`parteQueFicaPorItem`) uma prévia pura de leitura que recebe as quantidades candidatas e devolve a recusa (ou null); no detalhe da requisição,
partindo do `saldo_entregavel_na_ordem` de hoje, baixar do último item até a prévia passar. Contrato: o mesmo campo, aditivo. Atenção: a prévia
roda hoje dentro das duas travas da entrega; no detalhe roda sem trava (só lê). **Já pronto, não reabrir:** o campo, a tela (o menor), o fallback
sem o campo (B1675).

**Pendências desta etapa que a empresa decide (não são tarefa até a resposta):** confirmar a **B1676** (se "não", tirar os quatro status de
`STATUS_QUE_NAO_MEDE` em `toolStateMachine.js` e da cópia em `InspecoesAlmoxarifado.js`, e reescrever (10c)/(5b)); **D (286)** 1 (a restrição na
baixa revertida) só se aparecer na operação — o conserto é o mesmo do selo da lista de Ferramentas (a baixa grava a condição e `restricaoVigente`
para de ler a manutenção anterior à reversão).

## Verificação (rodada depois de `11ee369a`, cada suíte sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **699/703 arquivos OK**; os 4 que falham são os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`) — nenhum do almoxarifado.
  `medidasInspecao.api.test.js` **30/30** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: Jest **271/271 suítes, 3500/3500 testes** (`--maxWorkers=2`, sozinho); `CI=true npx react-scripts build`: *Compiled successfully*.
