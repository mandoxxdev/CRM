# Etapa 287 — A janela de entrega na segunda rodada pela previa da propria entrega (C569) e a origem da separacao em prateleira bloqueada (C570)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_entrega-segunda-rodada-e-origem-bloqueada.md` (2h15), commit `a76a6d7d`. Feature
> `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" dos planos da 285 e da 286.
> **Fatia visivel:** a janela "Entregar escolhendo de onde sai…" e o botao "Confirmar Entrega e Baixar Estoque" deixam de vir com uma combinacao
> que a entrega recusa na segunda rodada; o botao de um clique fica apagado com o motivo quando a prateleira da separacao foi bloqueada, e a
> janela nao pre-escolhe a prateleira bloqueada.

## Fase 0 — medido (sobre `feeaabd5`)

- **A porta** (`entregarSemTrava`, `requisitionService.js` 3216-4003): as recusas da PORTA acontecem antes da primeira baixa (o `try` das
  passadas, ~4003) — *Fase 2, achado 4: "TODAS" estava errado; as do motor dentro do laco (serie, '2p', saldo negativo, a linha que nao cobre a
  planejada) ficam fora da previa; os materiais que recebem o campo ja excluem serie e '2p'*. Entre o comeco e esse `try` o unico gravador e a alcada de valor (`valueApprovalService.verificarBloqueioLiberacao`, grava
  `AGUARDANDO_APROVACAO_VALOR` e manda e-mail). O resto so le: grep de `dbRun|INSERT|UPDATE|DELETE|registrarMovimentacao` na faixa so acha as
  closures `baixar` (definidas, nao chamadas antes do `try`). Nenhuma leitura usa o contexto da trava (`AsyncLocalStorage`) — grep de
  `naTrava|adiar|getStore` vazio na faixa.
- **C569 reproduzido** (`[RN-287.01]` vermelho sobre HEAD): L2 3 em A01 e 2 em B01, L1 1 em A01 e 2 em B01; item 1 (4) separado 2 de (A01, L2) e 1
  entregue; item 2 (3) no automatico; B01 bloqueada → `saldo_entregavel_na_ordem` = **3 e 2**; a porta com 3 e 2: 400 *"⟨material⟩: não é possível
  entregar 2 un — faltam 2 un em lote que pode sair. O resto do lote L2 está separado na caixa de ⟨REQ⟩ ou em prateleira bloqueada ou sem
  endereço. … ou entregue 2 un a menos."*, nada baixado.
- **C570** (`[RN-287.06]` vermelho sobre HEAD): o detalhe junta a origem (`lsep`) mas nao manda se ela esta bloqueada; a tela
  (`itensEntregaDiretaImpedida`, `planejadaPendenteImpedida`, Etapa 231) so olha o lote. A janela busca `/estoque/:id/saldos`, que ja traz
  `localizacao_bloqueada` por linha (Etapa 240) e a tela da requisicao nao le. A porta com a planejada em prateleira bloqueada: 400 *"⟨material⟩: a
  origem da separação (⟨cod⟩) não serve mais (Localização ⟨cod⟩ está bloqueada) — entregue escolhendo de onde sai"*.

## Decisoes

- **B1680** — a previa e a **propria porta** em modo `simular` (`entregarSemTrava(..., { simular: true })`): as mesmas leituras e recusas,
  **sem** a conferencia obrigatoria de material critico (nao depende da quantidade — zerar o campo por ela tiraria da tela a mensagem que ensina) e
  **sem** a alcada (grava), parando antes da primeira baixa. Exportada como `previaDaEntrega(db, requisicaoId, itensAtendidos)` → `null` (passa) ou
  a mensagem (4xx); erro 5xx relanca. **Descartado:** extrair uma funcao pura das ~800 linhas (o plano da 285 propunha) — duas copias da conta
  divergem (ja falhou: tela × Fila ate a 251); com o modo `simular` nao existe segunda copia. Roda **sem trava** no detalhe (so le, como o resto do
  detalhe); a porta de verdade continua conferindo sob as duas travas.
- **B1681** — no detalhe, so nos materiais em que o campo da 285 ja vem e com a requisicao em status de entrega: monta o um clique dos itens daquele
  material com o campo; passa → nada muda. Senao, **na ordem do pedido** (*Fase 2, achado 2: a 1a versao ia do ultimo para o primeiro e zerava o
  item de tras quando o da frente recusava em qualquer quantidade*): todos em 0; cada item, com os anteriores fixados e os de tras em 0, leva o
  campo se passar, senao o maior que passa (inteiro quando o campo e inteiro; senao 12 bisseccoes a 6 casas, para baixo). O item cuja origem a
  tela nao oferece no um clique (lote impedido, peca presa que nao a deixa sair, prateleira bloqueada) entra na previa como a janela o manda
  no automatico (`origem_automatica`) — *Fase 2, achado 1: senao virava 0 pela recusa da planejada*. **Todo valor gravado foi aceito pela previa
  com os anteriores** (invariante); o campo so diminui. Teto: 40 previas por material (estourou → os itens ainda nao conferidos ficam 0, com log). **Descartado:**
  rodar a previa em todos os materiais (custo em todo detalhe; o C569 so existe onde a simulacao da 285 roda).
- **B1682** — C570: campo aditivo `origem_separacao_bloqueada` (booleano) no detalhe. A tela: o item com parte planejada pendente nessa prateleira
  e quantidade a entregar apaga o um clique (como o lote impedido da 231), com a frase nova; a janela abre o item em "Escolha de onde sai" (nao
  pre-escolhe a prateleira, nem o automatico — seria uma troca que ninguem pediu, a mesma razao da B1518); e a opcao de prateleira bloqueada no
  "Sai de" da entrega vem desabilitada com " — prateleira bloqueada" (a porta a recusa: *"Localização ⟨cod⟩ está bloqueada"*). **Descartado:** tirar
  o item do um clique e entregar os outros (a 231 apaga; manter o mesmo gesto).

## Regras de negocio

- **RN-287.01** (C569) — o cenario da Fase 0: o campo nao e mais 3 e 2; o que ele traz (os > 0, sem origem: o um clique) → `PUT /entregar` 200.
- **RN-287.02** — previa que passa de primeira: o campo e o da 285 (o T6: 4 e 0, igual a Fila).
- **RN-287.03** — o detalhe nao chama a alcada e nao grava nada (status, livro, fisico, entregue); a entrega de verdade chama (controle).
- **RN-287.04** — material critico: sem a segunda conferencia, o campo e o mesmo de com ela (a recusa da conferencia nao zera o campo).
- **RN-287.05** — a previa lanca (erro de leitura): o detalhe 200 sem o campo (B1675). Sem a sonda o campo vem (controle).
- **RN-287.06** (C570) — item separado de A01 sem lote, A01 bloqueada depois: o detalhe `origem_separacao_bloqueada: true` (false com A01 livre);
  o um clique e recusado com a frase literal acima, nada baixado; com `origem_automatica: true` → 200, `SAIDA Z287P-01 3`.
- **RN-287.07** (tela) — com `origem_separacao_bloqueada: true` e parte planejada pendente: o botao de um clique apagado; o aviso
  *"⟨material⟩: separado de ⟨cod⟩ — a prateleira está bloqueada. A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde
  sai…"."*; o `title` do botao *"O lote ou a prateleira de onde a peça foi separada não sai — use "Entregar escolhendo de onde sai…""*. Sem o campo
  (ou false): o botao ativo (controle).
- **RN-287.08** (tela) — na janela, o mesmo item abre em *"Escolha de onde sai (a prateleira da separação está bloqueada)"* e o **Confirmar Entrega**
  espera a escolha; a linha da prateleira bloqueada no "Sai de" vem desabilitada com *" — prateleira bloqueada"*.
- **RN-287.11** (*Fase 2, achados 1 e 2*) — lote material, item 1 (2) separado de (B01, L1), item 2 (2) no automatico, L2 4 em A01, B01
  bloqueada: o campo e **2 e 2** (nenhum zerado); o um clique e recusado (*"… a origem da separação (Z287B-01) não serve mais …"*, a tela o
  apaga); a janela (item 1 no automatico) → 200.
- **RN-287.01b** — o maior que passa no meio: o cenario da .01 com mais 1 do L1 em A01: o campo e **3 e 1** (3 e 2 recusa).
- **RN-287.09** — sem prateleira bloqueada (B01 livre), o campo nao vem (como a 285).
- **RN-287.10** (sonda diferencial, Fase 5) — cenarios aleatorios montados duas vezes da mesma semente: o pre-preenchimento antigo (a conta da tela
  replicada e o campo da 285) num, o novo no outro → nenhum aceito antes e recusado agora; nenhum valor novo maior que o antigo.

## Contrato (congelado)

- `GET /api/almoxarifado/requisicoes/:id` — por item, **aditivo**: `origem_separacao_bloqueada` (booleano). `saldo_entregavel_na_ordem` igual ou
  **menor** que o da 285, so nos mesmos itens. Nenhum outro campo muda.
- `PUT /api/almoxarifado/requisicoes/:id/entregar` — **nada muda** (as mesmas recusas, a mesma ordem; a alcada continua sendo chamada).
- `requisitionService.previaDaEntrega(db, requisicaoId, itensAtendidos)` → `Promise<null | string>`; `requisitionService.anotarEntregavelNaOrdem`
  passa a receber `requisicaoId` e o status da requisicao (`PODE_ENTREGAR` → roda a previa; fora, nao).
- `GET /api/almoxarifado/fila-separacao` — nada muda (a Fila continua a simulacao da 283; C569 so na janela).

## Tasks

- [x] **T1 (tronco, servidor)** — `3e3f6e14` (9/9; 4 vermelhos sobre HEAD; 9 sabotagens, todas derrubam o cenario certo) — teste `server/tests/api/entregaSegundaRodadaPelaPrevia.api.test.js` (RN-287.01..06, .09; 4 vermelhos sobre HEAD,
  .04 e .09 verdes de proposito: guardam regressao — o controle e a sabotagem); `simular` na porta, `previaDaEntrega`, o ajuste no detalhe, o campo
  `origem_separacao_bloqueada`. Sabotagens (perl, ancora contada, md5).
- [x] **T2 (galho, tela)** — `b1847a6d` (4/4; 3 vermelhos sobre HEAD; 5 sabotagens; Requisicoes* 32/32, 472/472) — `client/src/components/almoxarifado/RequisicoesEntregaOrigemBloqueada.test.js` (RN-287.07/.08); sabotagens.
- [x] **T3** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-287.10) — achados absorvidos em `1db7bc22` (abaixo).
- [x] **T4** — suites sozinhas; fechamento (números na Verificação).

## Pontos de atencao

- A previa sem trava pode ler um estado que muda antes do clique — o numero e um pre-preenchimento; a porta decide sob as duas travas (como antes).
- A ordem do pedido: o campo e "na ordem"; quem entrega so o item de tras pode levar mais (B1674 continua).
- A tela toma o menor entre a conta dela e o campo: um valor menor que o verificado pela previa nao foi verificado (a diferencial da Fase 5 mede).

## Fase 2 (revisor fresco, uma passada, leitura e sem sonda)

1. **[trava, absorvido]** a previa mandava sempre o um clique (sem origem): o item com a origem da separacao impedida (prateleira bloqueada, lote
   impedido, peca presa) recusava em qualquer quantidade e virava 0, mas a janela o manda no automatico e a 285 aceitava → `origem_automatica`
   na previa desses itens (B1681), `[RN-287.11]`.
2. **[trava, absorvido]** o laco do ultimo para o primeiro zerava itens que passariam → na ordem do pedido (B1681), `[RN-287.11]`.
3. **[media, medido na Fase 5]** a tela toma o menor entre a conta dela e o campo: uma combinacao abaixo do campo nao foi conferida pela previa
   (a guarda que fica do item da frente pode tirar espaco do automatico do de tras). Vai para a sonda diferencial (RN-287.10).
4. **[media, absorvido — redacao]** "TODAS as recusas antes da primeira baixa" (Fase 0) estava errado (acima).
5. **[media, absorvido]** a janela precisa passar pela `planejadaPendenteImpedida` (pre-escolha, Confirmar, opcao "Planejada da separacao"):
   feito assim no T2, com o rotulo proprio.
6. **[baixa, absorvido]** a sonda da RN-287.05 so vale se a chamada interna for por `module.exports` (e e); o livro da RN-287.06 sai sem endereco
   (o automatico): o teste afirma `[SAIDA, null, null, 3]` e que nada saiu de A01.

## Fase 5 (revisor fresco, adversarial, sondas executadas e mantidas no scratchpad, fora do repositório)

**Diferencial (RN-287.10):** 1300 cenários aleatórios (3 sementes: 500/400/400), cada um montado duas vezes da mesma semente — o pré-preenchimento
antigo (a conta da tela copiada de `RequisicoesList.js` e o campo da 285, com `previaDaEntrega` stubada para null) num, o novo no outro — e o um
clique mandado pela rota. Antigo 913 aceitos / 241 recusados; novo 1001 / 120. **Nenhum aceito antes e recusado agora; nenhum valor novo maior.** Os
120 recusados novos não têm o campo (item único, todo o estoque em prateleira bloqueada) e são recusados igual no antigo. Com o campo (~490 cenários):
zero recusas — o achado 3 da Fase 2 (o menor da tela não conferido) **não se reproduziu**. Custo: num caso de 3 itens que ajusta, o detalhe de ~44 ms
/ 139 consultas para ~120 ms / 407 (6 prévias de ~45 consultas); sem ajuste, uma prévia.

1. **[média, reproduzido, absorvido — `1db7bc22`]** a cláusula do lote impedido em `origemQueAJanelaNaoOferece` sem prova (tirá-la: 0 e 1 em vez de
   2 e 1, nada caía) → `[RN-287.11b]`; a sabotagem derruba.
2. **[baixa, reproduzido, absorvido — `1db7bc22`]** decimal: 12 bissecções em 2,5 davam 0,499876 (sobrava 0,000124 pendente) → a busca anda em
   inteiros na escala das casas do próprio campo: 3 e 0,5. `[RN-287.01c]`; a sabotagem (casas = 0) derruba.
3. **[baixa, lido, absorvido — `1db7bc22`]** a peça presa (`lote_separacao_nao_cobre`): a tela só apaga o um clique acima do que pode sair; a prévia
   agora usa a mesma régua. **Sem cenário montado: a sabotagem dessa régua não derruba teste** — declarado (D (287) 5).
- Tentado e não quebrou: a prévia com a alçada ligada (limite 0,01): status, itens, livro, estoque e e-mails intocados; a bissecção inteira e o teto
  de prévias; item de outro material com prateleira bloqueada na mesma requisição; status fora de entrega (o campo não é ajustado).

## Divergências do plano

- A prévia não é uma função extraída (o plano da 285 propunha): é a própria porta em modo `simular` (B1680).
- O laço do último para o primeiro (1ª versão) foi trocado pela ordem do pedido antes do commit (Fase 2, achado 2).
- A busca decimal mudou na Fase 5 (bissecção a 6 casas → casas do campo).
- RN-287.01b, .01c, .11 e .11b nasceram nas revisões.

## Retro (4 números)

- Rodadas de correção até verde: 2 (Fase 2 — a ordem e o automático, antes do commit; Fase 5 — três achados).
- Achados: Fase 2 — 6 (2 trava absorvidos, 1 medido na Fase 5 e não reproduzido, 3 de redação/prova); Fase 5 — 3 (2 reproduzidos, 1 lido). Ruído: 1
  (o achado 3 da Fase 2, não reproduzido em ~490 cenários com o campo).
- Paralelismo: tronco e galho no mesmo executor, em sequência; as duas revisões rodaram em paralelo com a execução e a documentação.
- Defeito que escapou: (preencher na etapa seguinte). Da 286: nenhum apontado.

## Próxima tarefa detalhada — C568: o item separado de várias prateleiras entra na conferência antes da baixa

- **O defeito (plano da 284, "Anterior a esta etapa"):** o material com um item de outras prateleiras da caixa ('2p', Etapa 270) fica fora da simulação
  do lote só em prateleira bloqueada que a entrega faz antes da primeira baixa (`foraDaPreviaDoLote` em `entregarSemTrava`, ~3970): com L1 com a
  parte de R1 em *B* e uma prateleira bloqueada, a entrega de R1 respondeu 400 *"Localização X está bloqueada"* **depois** de baixar A/L0 3.
- **Caminho provável:** a simulação (`lotesAteABloqueada`/`simularAteABloqueada`) passa a descontar, antes dos automáticos, o que a sub-passada '2p'
  tira de cada prateleira (as `partesPreferidas` dos planos, limitadas ao que a linha tem livre — a mesma conta do laço '2p'); o material deixa de
  ficar fora. Recusa nova só onde hoje a recusa vem depois de baixar (provar com a diferencial desta etapa, adaptada).
- **Pontos de atenção:** a passada '2p' lê as linhas na hora (depois das passadas 0/1); a simulação tem de seguir a mesma ordem. A prévia do detalhe
  (desta etapa) herda a correção sem mudança (ela é a porta).
- **Já pronto, não reabrir:** a prévia no detalhe (B1680/B1681), o campo da prateleira (B1682).
- Candidatos depois: **C567**, **D (287) 1** (a Fila pela mesma prévia — medir o custo antes: a Fila lista muitas requisições).

## Verificação (rodada depois de `1db7bc22`, cada suíte sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **700/704 arquivos OK**; os 4 que falham são os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`) — nenhum do almoxarifado.
  `entregaSegundaRodadaPelaPrevia.api.test.js` **11/11** e `entregaNaOrdemDoDetalhe.api.test.js` **6/6** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0 (saída 0 nas três).
- Cliente: Jest **272/272 suítes, 3504/3504 testes** (`--maxWorkers=2`, sozinho); `CI=true npx react-scripts build`: *Compiled successfully*.
