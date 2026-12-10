# Etapa 326 — A janela de entrega nao sugere a serie de um lote esvaziado por outro item da mesma entrega (D (289) 2)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md`, item 4 (1h, informada em 09/12).
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da 325 (D (289) 2).
> **Numero:** 326 — a sequencia e uma so entre os modulos; a 325 foi a ultima.
> **Fatia visivel:** sim — na janela **Entregar escolhendo de onde sai…** a serie desse lote vem apagada, com o motivo ao lado e uma frase embaixo.
> Registrado na letra B (B1708).

## Fase 0 — medido (sobre `cf0d381d`)

- **Pela rota (o que a janela deixava mandar):** material com serie e lote; L1 com SA em A01 (livre) e SB em B01 (bloqueada), L2 com S1 e S2 em C03;
  dois itens de 1, separados no automatico. `PUT /entregar` com item 1 = SA e item 2 = SB → 400 *"⟨material⟩: Localização B01 está bloqueada"*, nada
  baixado (a conferencia da 289 ja recusa antes). **Com as series trocadas (item 1 = SB, item 2 = SA) tambem recusa** — a saida pelo lote das series
  tira primeiro da prateleira livre, na ordem dos itens, qualquer que seja a serie (RN-326.02). As duas series no **mesmo** item passam (o lote
  comeca na livre, C571; RN-326.03).
- **Pela tela (teste de componente, mock so no HTTP):** com SA marcada no item 1, a janela ainda deixava marcar SB no item 2 (`desabilitadas(2)` =
  `[101]`, esperado `[101, 102]`); 4 de 4 vermelhos sobre HEAD.
- **Causa:** a listagem de series (`GET /materiais/:id/series`) dizia so o estado de agora (`lote_so_em_prateleira_bloqueada`, Etapa 289); a janela
  le uma vez ao abrir e nao sabia quanto do lote esta em prateleira livre, entao nao podia descontar o que os itens acima levam.
- **Nao ha previa por rota** que a janela possa chamar: `requisitionService.previaDaEntrega` so e usada dentro do servidor (o entregavel na ordem,
  Etapa 287), e devolve so a frase da recusa, sem dizer qual serie.

## Decisao (B1708)

**Escolhido:** a listagem de series ganha, por serie, `lote_saldo_livre` (o saldo do lote nas linhas com saldo > folga em prateleira nao bloqueada,
a linha sem endereco conta como livre — a mesma regua do motor e da `lote_so_em_prateleira_bloqueada`; null sem lote e no material que aceita saldo
negativo). A janela, para o item que sai pelo lote das series (sem prateleira escolhida e sem a parte da separacao), soma as series marcadas nos itens
**acima** do mesmo material que saem pelo mesmo caminho e sao todas de um lote so; se isso leva todo o livre do lote e o lote tem peca em prateleira
bloqueada (`lote_saldo_positivo - lote_saldo_livre > 0`), a serie desse lote vem apagada com *" · lote L1 — o que está em prateleira livre já sai por
um item acima: não sai"* e a frase; a marcada que ficou assim continua marcada e desmarcavel, e o **Confirmar** fica travado ate desmarcar.

**Descartado:** (1) rota nova de previa chamada a cada marcacao (N chamadas por janela; a previa devolve so a frase da recusa, nao qual serie
apagar); (2) seguir na tela as prateleiras de cada linha do lote (duplicaria o claim do motor; o total livre basta para o caso medido);
(3) contar o item com prateleira escolhida ou com a parte da separacao (passada 0 e passada 2 — outra ordem no laco, sem caso medido; fica D (326) 1);
(4) apagar tambem a serie ja escolhida em outro item (ja vem apagada por "Já escolhida em outro item"; o rotulo novo seria ruido).

Conservadora: so apaga quando a recusa e certa (o que os itens acima levam so tira do livre); nunca apaga o que a entrega aceitaria. A porta da
entrega nao muda (ja recusa antes de baixar desde a 289).

## Regras

- **RN-326.01** — `GET /materiais/:id/series` devolve `lote_saldo_livre` (numero) por serie: 2 com B01 livre, 1 com B01 bloqueada; a linha sem
  endereco conta, a negativa nao; null no material que aceita saldo negativo (cadastro ou geral) e na serie sem lote.
- **RN-326.02** — (a rota, o que a janela agora evita) duas series do L1 em dois itens, B01 bloqueada → 400 *"⟨material⟩: Localização ⟨B01⟩ está
  bloqueada"*, nada baixado, nas duas ordens das series; trocando a do item 2 por uma do L2 → 200.
- **RN-326.03** — (controle) as duas series do L1 no mesmo item → 200; com B01 livre, em dois itens → 200.
- **RN-326.04** — (janela) SA marcada no item 1: no item 2 SB vem apagada com o rotulo e a frase; SA so "ja escolhida"; o item 1 sem rotulo nem
  frase; marcando S1 no item 2 o Confirmar manda `[{1, [101]}, {2, [103]}]`.
- **RN-326.05** — qualquer serie do L1 no item 1 (SB) apaga a outra (SA) no item 2.
- **RN-326.06** — a serie marcada no item 2 antes de marcar o item 1: fica marcada, desmarcavel, com o rotulo; o Confirmar travado; desmarcada,
  vem apagada; marcando S2, o Confirmar libera.
- **RN-326.07** — (controle) livre que sobra (2 de 3), sem o campo (null ou ausente), sem peca bloqueada (livre = positivo): nada apagado.

## Contrato

- `GET /api/almoxarifado/materiais/:id/series` — aditivo: `lote_saldo_livre: number | null` por serie. Nada mais muda.
- `PUT /requisicoes/:id/entregar` — sem mudanca.

## Travas

So leitura (um `SELECT` a mais na listagem de series, sem trava, como as colunas da 232/246/289). Nenhuma porta de gravacao mudou.

## Tasks

- [x] **T1 (servidor + tela)** — `f5ec6acf` — `seriesService.listarSeriesDoMaterial` (`lote_saldo_livre`) e `RequisicoesList.js`
  (`saiPeloLoteDasSeries`, `serieDeLoteEsvaziado`, o rotulo, a frase e a trava do Confirmar em `entregaSeriesPendente`). Testes:
  `server/tests/api/entregaSerieDeLoteEsvaziadoNaMesmaEntrega.api.test.js` 3/3 (sobre HEAD: .01 vermelho — `lote_saldo_livre` undefined; .02 e .03
  verdes, a porta ja recusava) e `client/src/components/almoxarifado/RequisicoesEntregaSerieDeLoteEsvaziado.test.js` 4/4 (sobre HEAD 4 vermelhos).
  **Sabotagens (perl, ancora contada = 1, copia em pastas separadas do scratchpad para servidor e tela, md5 antes/sabotado/restaurado):**
  S1 tela: `serieDeLoteEsvaziado` devolve sempre false (md5 `3173f31a…` → `9c6386fd…` → `3173f31a…`) → .04 (linha 124, `desabilitadas(2)`), .05
  (linha 142, a mesma) e .06 (linha 152, o rotulo) vermelhos, .07 verde; S2 tela: sem a trava do Confirmar (`06c28ce7…`) → so .06, linha 153
  (`confirmarJanela().disabled`, esperado true); S3 servidor: `lote_saldo_livre` sem o filtro da prateleira bloqueada (`20169c61…` → `d8581bd3…` →
  `20169c61…`) → so .01, pelo caso "B01 bloqueada" (SA/SB 2 em vez de 1).
- [x] **T2** — suites (abaixo) e fechamento.

Sem Fase 2/Fase 5 por agente fresco nesta fatia (1h) — registrado como divergencia.

## Divergencias do plano

- A proxima tarefa da 325 sugeria "a janela apagar a serie cujo lote a conferencia diz que nao alcanca" usando `previaDaEntrega`. Nao ha rota de
  previa para a janela, e a previa nao diz qual serie; ficou pela conta do livre do lote na tela (B1708, descartado (1)).
- Nao houve revisao do plano nem revisao adversarial por agente fresco (fatia de 1h da fila de 09/12).

## Retro (4 numeros)

- Rodadas de correcao ate verde: 0 no codigo (o teste da tela ajustado duas vezes antes do verde: o botao que abre a janela e a expectativa do item 1
  que ja tem a quantidade; o do servidor uma vez: entrada em prateleira bloqueada e recusada).
- Achados de revisao: nenhuma revisao por agente fresco (acima).
- Paralelismo: nenhum (um tronco).
- Defeito que escapou (da 325): nenhum medido.

## Proxima tarefa detalhada — item 5 da estimativa de 09/12: Frota D21 (status da manutencao conferido ao salvar)

Fila: `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md`, item 5 (45min, informada em 09/12): *"Frota: status da
manutenção conferido ao salvar — A manutenção passa a aceitar só os status Agendada, Em andamento e Concluída, com aviso quando vier outro valor."*
Depois: item 6 (Frota D22, o portal recarrega os veiculos ao abrir a Saida).

- **Onde ler primeiro:** `specs/modulo-frotas/` (o README do modulo e a D21 no fim do plano Frota 14 — `ls docs/superpowers/plans | grep -i frota`)
  e as rotas/servico da manutencao em `server/routes/` (achar por `grep -rn "manutenc" server/routes server/services | grep -i status`). Ler o que a
  Frota 13 (fim da manutencao, estimativa de 01/12) fez com o status antes de mudar.
- **Contrato provavel:** `POST`/`PUT` da manutencao passam a recusar com 400 e frase literal o `status` fora de `AGENDADA`, `EM_ANDAMENTO`,
  `CONCLUIDA` (conferir os valores gravados no banco e os que a tela manda antes de congelar — pode haver legado com outro texto; medir com um
  `SELECT DISTINCT status` no teste ou na base de prova, nunca em producao). A tela mostra a frase (toast). Teste pela rota real com
  `testApp.js` (o `requirePermission` real), controle positivo pela sabotagem.
- **Pontos de atencao:** nao e almoxarifado — sem as travas do estoque; o documento de novidades e o da Frota (`docs/frotas-*` — conferir o nome);
  a estimativa ja foi informada (nao refazer; medir no fechamento com o grupo `Status manutencao=status da manutencao|D21`).

## Verificacao

Rodada sobre o codigo de `f5ec6acf` (antes do commit, arvore identica), cada suite sozinha, sem nada em paralelo:

- Os arquivos de `server/tests/api` que citam "entrega", "entregar" ou "serie" (laco um a um, codigo de saida lido): **350/350 OK**, 0 falhas
  (inclui `entregaSerieDeLoteEsvaziadoNaMesmaEntrega` 3/3 e `entregaSoLoteNaPrateleiraBloqueada`).
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- Tela: as suites de `RequisicoesEntrega*`, `RequisicoesEntregavelDividido`, `RequisicoesPreSelecaoFluxo` e as de serie (`--maxWorkers=2`):
  **17 suites / 258 testes**; todas as que importam `RequisicoesList` (37 arquivos): **37 suites / 537 testes**, 0 falhas.
  `CI=true npx react-scripts build`: **Compiled successfully** (sem aviso).
- `npm run test:api` completo: **nao rodado aqui** (pouca memoria na maquina; o Andre roda depois). `test:validation`, `test:safealter`,
  `test:sqlite`: nao rodados (sem schema tocado).
