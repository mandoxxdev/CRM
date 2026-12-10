# Etapa 325 — A padrao bloqueada na entrega: o material com lote que aceita saldo negativo, com peca separada num lote (D (293) 1)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md`, item 3 (1h30, informada em 09/12).
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da Compras 309 e do plano da 293 (D (293) 1).
> **Numero:** 325 — a sequencia de etapas e uma so entre os modulos; as Etapas 303 a 324 foram do Compras (a ultima, 324, em 10/12). A proxima
> livre era a 325.
> **Fatia visivel:** nenhum elemento novo na tela — a recusa tem a mesma frase; o que muda e que nada sai do estoque (o historico do material e a
> requisicao ficam como estavam). Registrado na letra B (B1707).

## Fase 0 — medido (sobre `02953b1b`, pela rota real, `testApp` com `requirePermission` real)

- **Reproduzido (RN-325.01, o P1 da Fase 5 da 293):** material com lote e saldo negativo (cadastro), padrao PP bloqueada (sem saldo). L1 2 em PA, L2 2
  em PB; outra requisicao R2 separa 1 de (PA, L1). R: item de 3, separado 1 de (PB, L2) e 2 numa rodada automatica. `PUT /entregar [{item, 3}]` →
  400 *"⟨material⟩: Localização PP está bloqueada"* **com `SAIDA PB/L2 1` e `SAIDA PA/L1 1` gravadas** (o teste novo, sobre HEAD: 5 de 6 vermelhos,
  todos pela assercao *"nada baixado (livro da requisicao)"* — o .05, de controles, verde nos dois).
- **Causa:** a fila FEFO da parte automatica (`lotesParaOAutomatico`) poe L1 (guarda de R2 → `linhas`, so o livre 1 de PA, fatia com endereco,
  origem estrita) e depois L2 (sem guarda → fatia sem endereco). No material que aceita saldo negativo o motor confere a PADRAO em toda saida sem
  endereco (`registrarMovimentacao`, RN-239.04) — so na hora do pedaco, depois da passada 0 (PB/L2) e da fatia de PA baixadas. A conferencia antes
  da baixa da 293 (`autoPelaPadrao`) deixava o material de fora quando **algum** lote tinha `linhas` (`fila.some(l => l.linhas)` → `continue`).
- **Mais dois casos medidos pela rota (vermelhos sobre HEAD):** (RN-325.03) o lote SEM guarda vence antes do lote com guarda: L1 2 em PA, L2 3 em PB
  com 1 guardado por R2; item de 2, 1 de (PA, L1) + 1 automatico → 400 com `SAIDA PA/L1 1` gravada. (RN-325.04) tres itens de 1: o 1o de (PB, L2)
  escolhido na entrega, o 2o automatico (sai por PA/L1, a prateleira guardada), o 3o automatico (so sobra L2, sem endereco) → 400 com `PB/L2 1` e
  `PA/L1 1` gravadas.

## Decisao (B1707)

**Escolhido:** a conferencia antes da baixa passa a alcancar o material com lote, saldo negativo e guarda em algum lote **quando um pedaco
automatico certamente leva alguma fatia ao motor sem endereco**, e a recusa entra como pendente na posicao desse pedaco no laco (o molde da Fase 2,
achado 1, da 293: `recusasPendentes` → a lista da passada 2 de `soLoteAteABloqueada`). "Certamente" por duas reguas, as duas so com o que vale em
qualquer caso (a guarda nao muda durante a entrega; o que os lotes com guarda dao por prateleira so diminui):

- (a) **pela soma:** os automaticos do material ate o pedaco pedem mais do que a soma do `saldo` de agora dos lotes com guarda;
- (b) **pela fila:** um lote sem guarda, com saldo certo na hora do pedaco (o de agora menos o que as passadas 0/1 e a '2p' tiram dele —
  `tiradoDoLote` da 283 — e menos tudo o que os automaticos anteriores pedem) e sem linha em prateleira bloqueada (nao vai para o fim da fila,
  Etapa 239), vem na fila antes de lotes com guarda cujo `saldo` somado nao cobre o pedaco.

**Descartado:** (1) recusar sempre que a padrao esta bloqueada nesse material (RN-293.04c e RN-325.05a passam hoje pela prateleira guardada — seria
recusa nova); (2) simular a fila inteira pedaco a pedaco, linha a linha (a passada 1, so o lote, tira pelo claim sem endereco sabido, e o lote que so
fica em prateleira bloqueada muda de lugar na fila — outra leitura, sem caso medido que as duas reguas nao peguem); (3) baixar e desfazer (sem
transacao; desfazer subtraindo pede a trava inteira); (4) mudar o motor (RN-239.04 — muda o que a saida avulsa aceita).
**Reversivel:** uma funcao pura (`automaticoCertoSemEndereco`) e um ramo no bloco da 293.

## Regras de negocio

Cenario base (P1): material com lote, saldo negativo pelo cadastro, padrao PP sem saldo; L1 2 em PA, L2 2 em PB; R2 separa 1 de (PA, L1); R com um
item de 3, separado 1 de (PB, L2) e 2 numa rodada automatica; PP bloqueada depois. Payload `[{item, 3}]`.

- **RN-325.01** — `PUT /entregar` → 400 *"⟨material⟩: Localização PP está bloqueada"*; nada baixado (livro sem SAIDA; fisico, linhas, lotes, series,
  reservas, movimentacoes do material, itens e status da requisicao intactos). **Antes:** a mesma frase com `PB/L2 1` e `PA/L1 1` gravadas. Com PP
  livre → 200 `[PB L2 1, PA L1 1, (sem endereco) L2 1]`.
- **RN-325.02** — o base num material sem saldo negativo no cadastro, com `permite_saldo_negativo_global = 1` → 400, nada baixado.
- **RN-325.03** (regua b) — L1 2 em PA (vence primeiro, sem guarda), L2 3 em PB com 1 guardado por R2; item de 2: 1 de (PA, L1) + 1 automatico → 400,
  nada baixado (pela soma nao recusaria: 1 <= 2). Com PP livre → 200 `[PA L1 1, (sem endereco) L1 1]`.
- **RN-325.04** (regua a, varios itens) — L1 2 em PA com 1 guardado por R2, L2 2 em PB; tres itens de 1: o 1o com "Sai de" PB — L2, o 2o e o 3o
  automaticos → 400, nada baixado; a previa tambem. So os itens 1 e 2 → a previa nao recusa (o automatico de 1 cabe em PA).
- **RN-325.05** (controles — nada de recusa nova) — (a) PA 3 (2 livres): o automatico de 2 sai todo por PA/L1 → 200 com PP bloqueada,
  `[PB L2 1, PA L1 2]`, previa null; (b) PP livre → 200; (c) so a parte (1 de PB/L2) → 200; (d) sem saldo negativo → 200.
- **RN-325.06** (a previa herda) — `previaDaEntrega` no .01 devolve a frase (antes: null); com PP livre, null.

## Contrato (congelado, sem mudanca de forma)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa *"⟨material⟩: Localização ⟨padrão⟩ está bloqueada"* (400) do
  material com lote que aceita saldo negativo, com guarda em algum lote, passa a vir **antes** de qualquer baixa quando a parte automatica certamente
  sai sem endereco. Nada que passava passa a recusar.
- `requisitionService.previaDaEntrega` — herda (a frase onde antes devolvia null).
- Interno: `automaticoCertoSemEndereco(fila, autos, tiradoPorLote, lotesComBloqueada)` (pura) → o item de `autos` ou null.

## Travas

So le (`dbGet`/`dbAll` + a funcao pura), dentro da `entregarSemTrava`, antes do `if (simular)` e da primeira baixa — na entrega de verdade sob as
duas travas (por requisicao → por material, `comTravaDaRequisicao`), sem pegar nenhuma trava nova e sem reentrancia. Nada novo grava.

## Tasks

- [x] **T1 (tronco, servidor)** — `23f853df` — teste `server/tests/api/entregaLoteSaldoNegativoComGuardaNaPadraoBloqueada.api.test.js` 6/6 (sobre HEAD
  5 vermelhos, todos pela assercao *"nada baixado (livro da requisicao)"* ou, no .06, pela frase da previa; o .05 verde nos dois). Codigo:
  `automaticoCertoSemEndereco` e o ramo `fila.some(linhas)` do bloco `autoPelaPadrao` em `requisitionService.js`.
  **Sabotagens (perl, ancora contada = 1, copia no scratchpad, md5 pos-conserto `63a6288d…` antes, sabotado diferente, restaurado igual;
  `git diff --stat` com o conserto intacto):** S1 sem gravar a recusa pendente → .01 .02 .03 .04 pela assercao *"nada baixado (livro da
  requisicao)"* e .06 pela frase da previa; S2 sem a regua (a) → so .04, pela mesma assercao; S3 sem a regua (b) → so .03, pela mesma assercao.
- [x] **T2** — suites (abaixo) e fechamento.

Sem tela: um tronco so. Sem Fase 2/Fase 5 com agente fresco nesta fatia (1h30, a regra e so leitura e as duas reguas tem cenario e sabotagem
proprios) — registrado como divergencia.

## Divergencias do plano

- A 293 sugeria "simular a fila por pedaco com `dividirPorLotes`"; ficou por duas reguas conservadoras (B1707, descartado (2)), que pegam o P1 e as
  duas variantes medidas. O que elas nao afirmam continua recusando depois de baixar: **D (325)** 1.
- Nao houve revisao do plano nem revisao adversarial por agente fresco (fatia de 1h30 pedida pelo Andre como item da fila de 09/12); a diferencial
  da 293 (`e293-f5`) nao estava mais no scratchpad — nao rodada.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 0 (o teste ajustado uma vez antes de rodar: a 1a versao do .04 separava mais do que o estoque).
- Achados de revisao: nenhuma revisao por agente fresco (acima).
- Paralelismo: nenhum (um tronco).
- Defeito que escapou: (preencher na etapa seguinte). Da 293: o D (293) 1 era limitacao declarada, nao defeito escapado.

## Proxima tarefa detalhada — item 4 da estimativa de 09/12: D (289) 2 (janela de entrega com serie de um lote esvaziado na mesma entrega)

Fila: `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md`, item 4 (1h, informada em 09/12). Depois: itens 5 e 6 (Frota).

- **O defeito (D (289) 2, novidades):** a janela **Entregar escolhendo de onde sai…** le as series de cada item ao abrir, uma vez; quando outro item
  da mesma entrega esvazia o lote (a prateleira livre dele), a janela ainda sugere a serie desse lote para o item seguinte, e a entrega recusa
  (*"⟨material⟩: Localização ⟨X⟩ está bloqueada"*, antes de baixar desde a 289). Ler a D (289) 2 inteira na letra D do documento de novidades e o bloco
  "Etapa 289" da spec 05 antes de medir.
- **Contrato que consome:** `GET` das series sugeridas da entrega (a janela; achar pelo componente `EntregarEscolhendo…` no cliente e a rota que ele
  chama) e `requisitionService.previaDaEntrega` (a conferencia da propria entrega, C569, que a janela ja usa para o "o que sai junto"). A porta da
  entrega (`PUT /entregar`) ja recusa antes de baixar — nao reabrir.
- **Caminho provavel:** a janela apagar/nao sugerir a serie cujo lote a conferencia diz que nao alcanca (o molde da 289: "a janela apaga a serie desse
  lote"), estendido ao lote esvaziado por outro item da mesma entrega — medir primeiro pela tela (teste de componente) e pela rota.
- **Pontos de atencao:** nao reabrir 283/289/292/293/325; a virgula (300-302) ja esta nas frases; estimativa ja informada (nao refazer, medir no
  fechamento com o grupo `Serie esvaziada=D \(289\) 2`).

## Verificacao

Rodada depois de `23f853df` (o commit de codigo), cada suite sozinha, sem nada em paralelo:

- Os 250 arquivos de `server/tests/api` que citam "entregar" ou "entrega" (laco um a um, codigo de saida lido): **250/250 OK**, 0 falhas
  (inclui `entregaLoteSaldoNegativoComGuardaNaPadraoBloqueada` 6/6, `entregaPadraoBloqueadaSaldoNegativoESegundoAutomatico` 9/9 e as outras da padrao
  bloqueada).
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `npm run test:api` completo: **nao rodado aqui** (pouca memoria na maquina; o Andre roda depois). `test:validation`, `test:safealter`,
  `test:sqlite`: nao rodados (sem schema tocado). `coordenadaGuardadaMigracao`: nao se aplica (sem schema).
- Cliente: nao rodado — a etapa nao mexe no cliente.
