# Etapa 366 — As peças separadas em outra prateleira no "Sai de" e na saída por série (D (284) 1 e 2, B1807/B1808)

Itens 2 e 3 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_entrega-prateleira-bloqueada-e-separado` (1h30 cada). Fonte: a
**D (284)** do documento de novidades e o plano da 284 (`2026-12-01-almoxarifado-etapa284-outra-prateleira-guarda.md`, Fase 0 e Fase 2 item 5).
Executada sem subagentes (pedido desta rodada): as revisões são minhas.

## Fase 0 — medido pela rota (sobre `f475f590`, teste `pecasSeparadasEmOutraPrateleira.api.test.js` antes do conserto)

- **D (284) 1 reproduzido.** Sem lote: *A* 3, *B* 3, padrão *P* 10. Uma requisição com I1 8 (separa 3 de *A*, a primeira prateleira, e 2 de *B*,
  a outra) e I2 3 (separado no automático). O I2 entrega 3 escolhendo **"Sai de" B** → **200**, *B* a 0 (as 2 do I1 saíram com o I2). Na mesma
  entrega com o I1 no automático (5) e o I2 "Sai de" *B* 3 → **200**: *A* 3, *B* 3 do I2, e as 2 do I1 saíram da padrão sem endereço (a '2p'
  não achou mais *B*). A conta dos irmãos no "Sai de" (`guardaDosIrmaosNoPar`, Etapa 208) lia só a primeira prateleira dos itens.
- **D (284) 2 reproduzido, nas duas portas.** Série sem lote: *A* 1 (A1), *B* 2 (B1, B2), *C* 1 (C1); R1 pede 3 e separa 1 de *A* e 2 de *B*
  (a outra prateleira).
  - **Avulsa** (`POST /movimentacoes/v2`, tipo SAIDA, a série B1, padrão *P* 1): saiu de *B* (*B* a 1) — `fatiasDaSerieNaSaida` (Etapa 265,
    Fase 5) desconta só a primeira prateleira das caixas.
  - **Entrega** de R2 (1, separado no automático) com a série C1, sem padrão: a saída foi **sem endereço** e o motor tirou da maior linha (*B*, a
    da outra prateleira de R1) — C1 saiu do registro e *B* perdeu a peça. `fatiasDaSerieSemLote` (Etapa 252) chamava `claimSemLoteLevaGuarda` sem
    a requisição, e sem ela a régua da 284 (`itensEPartesSql`) não soma as outras prateleiras (B1670).

## Decisões

- **B1807** — no "Sai de" escolhido à mão (a passada do caso (c) da entrega, Etapa 200/208), a guarda dos **irmãos** no par passa a somar também
  as **outras prateleiras** de cada irmão (`partesEfetivas`), menos o que esse irmão pede do mesmo par pelo "Sai de" nesta entrega (já está no
  `ja` de quem confere: contar a parte inteira contaria duas vezes). O irmão no automático conta a parte inteira: a '2p' dele a leva nesta mesma
  entrega. **Descartado:** descontar o irmão que entrega nesta entrega escolhendo **outro** "Sai de" (a caixa dele encolhe e a parte efetiva
  some) — conta a parte inteira: recusa a mais só nesse canto, antes de baixar (declarado, D (366) 1). **Descartado:** mudar a frase do C497
  (a conferência dentro do laço, só texto) — continua lendo só a primeira prateleira. Reversível (sem o argumento, como antes).
- **B1808** — a saída por **série** lê a mesma régua da 284 (`itensEPartesSql`): a avulsa (`fatiasDaSerieNaSaida`) com as outras prateleiras de
  todas as requisições; a parte automática da entrega (`fatiasDaSerieSemLote`) com as das **outras** requisições (passa a requisição, como já
  fazem o automático sem série e o do lote). Quando a prateleira da série não cobre, o que acontece é **o de sempre na primeira prateleira**
  (B1626, RN-252.21): a avulsa cai no claim de sempre (a padrão, depois a maior) e a entrega na saída sem endereço. **Descartado:** recusar a
  série escolhida (a série que sai é a que o almoxarife tem na mão; a 265 e a 252 já escolheram "como antes" para a primeira prateleira).

## Regras de negócio (teste `pecasSeparadasEmOutraPrateleira.api.test.js`)

- **RN-366.01** — o I2 "Sai de" *B* 3 (2 de *B* são do I1) → 400 antes de baixar; *B* 1 → 200; o I1 entrega 5: 3 de *A* e 2 de *B*.
- **RN-366.02** — na mesma entrega, o I1 no automático e o I2 "Sai de" *B* 3 → 400 antes de baixar; com o I2 1 → 200, *A* e *B* a 0.
- **RN-366.03** — controle: o I1 "Sai de" *B* 2 (a parte dele) e o I2 "Sai de" *B* 1 → 200 (a parte não conta duas vezes).
- **RN-366.04** — controle: sem outra prateleira, o I2 "Sai de" *B* 3 → 200.
- **RN-366.05** — avulsa da série B1 (as 2 de *B* são de R1; padrão *P* 1) → o claim de sempre: *B* fica com 2, *P* a 0.
- **RN-366.05b** — controle: a mesma saída com *B* livre → sai de *B* (a prateleira da série).
- **RN-366.06** — controle: avulsa da série C1 (*C* livre) → sai de *C*.
- **RN-366.07** — a entrega de R2 com a série C1 → uma saída de *C*; *B* fica com as 2 de R1; R1 entrega 1 de *A* e 2 de *B*.

## Tasks (todas `tronco`, uma pessoa)

- [x] **T1** (`0d2d4d53`) — teste vermelho, conserto em `requisitionService.js` (B1807, B1808 entrega) e `stockService.js` (B1808 avulsa), controle positivo.
- [x] **T2** (`0d2d4d53`) — vizinhos (`entrega*`, `separacao*`, `requisicao*`, `serie*`, `lote*`, `localizacao*`, `bloqueio*` + `grep -l` dos dois serviços,
  `/entregar`, `/separacao`, `movimentacoes/v2`).
- [x] **T3** — verificação final das duas etapas (suítes inteiras, uma por vez) e fechamento.

## Pontos de atenção

- A entrega roda sob a trava por requisição e por material (CLAUDE.md); as leituras novas estão dentro delas (a passada do caso (c) e a parte
  automática). A avulsa roda o motor sob `naTravaDoMaterial`: `fatiasDaSerieNaSaida` já lia ali.
- `itensEPartesSql` sai exportada do `requisitionService` (a avulsa a lê pelo `require` preguiçoso que já existia).

## Fase 2 — revisão do plano (minha)

- *Até o último gesto:* separar (a separação já desconta as outras prateleiras da própria requisição, B1671) → entregar com "Sai de" à mão (a passada
  do caso (c), agora com as outras prateleiras dos irmãos) → a '2p' do dono (as peças ficaram) → excluir/estornar (devolvem onde saiu: nada muda). A
  série: avulsa (a mesma régua da origem, agora com as partes) → a entrega com série (a requisição passada, as outras requisições). Nenhum gesto
  posterior aceita o que o anterior recusa.
- *Achado:* a avulsa sem padrão cai no claim de sempre, que tira da maior — que pode ser a mesma *B*. A RN-366.05 usa a padrão, como o teste da
  265 (o "como antes" da primeira prateleira tem o mesmo limite) — declarado em D (366) 5.

## Execução (14/12/2026)

- **T1 — `0d2d4d53`.** Vermelho antes: 4 de 8 (RN-366.01, .02, .05 e .07); os controles .03, .04, .05b e .06 verdes. Depois **8/8**. Controle
  positivo (âncora contada = 1, cópia no scratchpad, md5 do pós `8238a03c` restaurado): (S1) sem o `pedidoNoPar` → .01 .02; (S2) sem descontar o
  pedido do irmão → .03; (S3) sem a requisição em `fatiasDaSerieSemLote` → .07; (S4) o `stockService` de antes → .05.
- **T2.** Vizinhos: 419 arquivos (os prefixos e o `grep -l` de `requisitionService`, `stockService`, `/entregar`, `/separacao`,
  `movimentacoes/v2`), `xargs -P 4`: **419/419**. Nenhum teste antigo travava o defeito (nenhum reescrito).

### Divergências do plano

- A RN-366.05 nasceu sem padrão e ficou com a padrão (o achado da Fase 2); entrou a RN-366.05b (o controle com *B* livre).
- `git pull --rebase` recusou com os documentos não commitados: o push do código foi com `--autostash` (1 tentativa a mais).

### Retro

- 0 rodadas de correção; 0 achados de revisão externa (revisões minhas, sem subagentes por pedido); sem paralelismo; nenhum defeito escapou para
  os vizinhos. Os dois itens couberam na estimativa (1h30 cada), sem passar de 2x.

## Verificação final das Etapas 365 e 366 (uma suíte por vez, depois de `0d2d4d53`; nenhum outro `test:api` rodando — só o `npm run dev` do André)

- `npm run test:api`: **780/782** arquivos (27 min 39 s). Os 2 que falham já falhavam antes, os de Propostas: `propostaBilingueTemplate`
  (BI-T01, pt-BR byte a byte) e `propostaPdfExigeLogin` (a lista de rotas abertas).
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- Jest (`--maxWorkers=2`): **322 suítes, 4015 testes**, todos verdes (de uma vez, sem dividir).
- `CI=true npx react-scripts build`: *Compiled successfully*, sem aviso.

## Próxima tarefa detalhada — D (365) 2: a janela de entrega não deixa marcar no mesmo item mais séries de um lote do que ele tem fora da bloqueada

- **Hoje:** a janela (`client/src/components/almoxarifado/RequisicoesList.js`, a conta da Etapa 326 — séries apagadas quando os itens **acima**
  levam tudo o que o lote tem fora da bloqueada) olha só os itens de cima; no **mesmo** item dá para marcar 2 séries do *L1* com só 1 peça do *L1*
  fora da bloqueada. Confirmar é recusado antes de baixar (*"⟨material⟩: Localização B-01 está bloqueada"*, Etapa 365, RN-326.03 reescrita) — sem
  estoque errado, mas o almoxarife só descobre no fim.
- **Contrato que consome:** o que a lista de séries já recebe (`GET /estoque/:id/series` ou o campo da 326 — conferir) com o livre do lote fora das
  bloqueadas; se não vier, o campo novo é aditivo.
- **Medir antes:** pela tela (Jest), o cenário da RN-326.03: *L1* 1 em *A01* e 1 em *B01* bloqueada, S1 e S2; marcar as duas no mesmo item.
- **Pontos de atenção:** a recusa da porta continua sendo a fonte da verdade (a tela só barra antes); material que aceita saldo negativo não tem a
  marca. Alternativa da fila: **D (366)** 1 (o irmão que escolhe outro lugar na mesma entrega), se aparecer na operação.
