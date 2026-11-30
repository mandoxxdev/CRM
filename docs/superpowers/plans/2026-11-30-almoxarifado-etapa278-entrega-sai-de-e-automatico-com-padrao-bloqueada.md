# Etapa 278 — "Sai de" num item e automático no outro, a padrão bloqueada: a entrega recusa antes de baixar (C562)

> Fora da estimativa de 23/11. Estimativa própria:
> `docs/estimativas/2026-11/estimativa_2026-11-30_entrega-sai-de-e-automatico-com-padrao-bloqueada.md` (1h), commit `751f62bf`.
> Feature: `specs/modulo-almoxarifado/05-separacao-picking` (a conferência da entrega). Etapa anterior: 277.

## Fase 0 — medido antes de prometer (teste executado sobre `54d62bf7`)

`entregaComPadraoBloqueada.api.test.js`, cenário da Fase 5 da 277 (item 2): X 5 em P01 (padrão livre); Y sem controle de lote, padrão
Z277PB-01 bloqueada, 4 em P01 (2 guardadas por outra requisição com "Sai de" P01) e 3 em A01; requisição X 2, Y 2 com **Sai de** P01, Y 3 no
automático → **400 `"<Y>: Localização Z277PB-01 está bloqueada"` com entregue `[2, 2, 0]`** (X 5 → 3; P01 de Y 4 → 2; status
`EM_SEPARACAO`). Só com Y (os dois itens): o mesmo, `[2, 0]`. **A descrição do plano da 277 estava certa.**

**Por quê:** a prévia da 277 pula o material que tem pedaço com origem (`semPreviaDaPadrao`), porque as fatias do automático
(`fatiasSemLoteParaOAutomatico`) dependem das linhas, e a baixa do "Sai de" muda as linhas antes do automático. Na hora da baixa: P01 2 (livre 0,
a guarda), A01 3 → o claim de sempre tira 3 de A01 sem levar guarda → fatias `null` → o motor sem endereço confere a padrão → 400.

## Regras de negócio

- **RN-278.01** — Requisição com X e Y; Y com um item "Sai de" P01 (passada 0) e outro no automático que, depois da baixa do "Sai de", iria ao
  motor sem endereço; a padrão de Y bloqueada → 400 `"<Y>: Localização <código> está bloqueada"` **antes** de qualquer baixa (livro, saldo,
  entregue e status intactos).
- **RN-278.02** — O mesmo só com Y (os dois itens): o mesmo 400, nada baixado.
- **RN-278.03** (controle) — O mesmo com a padrão livre: 200 (P01 2 pelo "Sai de", A01 3 pelo automático).
- **RN-277.04c continua 200** — Y com "Sai de" e automático em que, depois da baixa do "Sai de", o automático sai por fatias com endereço:
  nenhuma recusa nova (é o caso que a primeira versão da 277 recusava por ler as linhas de antes).
- **RN-277.01 a .05** continuam como estão.

## Contrato (congelado)

`PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma rota, coluna ou frase nova. A recusa é a frase do motor com o nome do material na
frente (`"<material_nome>: Localização <código> está bloqueada"`, 400), a mesma da 277.

## O conserto (T2)

Em vez de pular o material com pedaço com origem, a prévia **simula** o que as passadas 0 tiram das linhas sem lote antes do automático:

1. `claimSemLoteLevaGuarda` e `fatiasSemLoteParaOAutomatico` ganham um parâmetro opcional `tiradoPorLoc` (Map endereço → quantidade): as linhas
   sem lote são lidas com esse desconto antes do filtro `> 0` e da ordem do claim (a ordem do claim é pela quantidade **da hora**). Sem o
   parâmetro, nada muda (todos os chamadores atuais).
2. Na prévia, o material com pedaço com origem só fica de fora se algum pedaço com origem dele **não** for passada 0 sem lote (só lote, ou
   endereço + lote) — esse continua como antes. Os demais: `tiradoPorLoc` = soma dos pedaços com origem do material por endereço; se em algum
   endereço o tirado passar da linha (`lote_id IS NULL`), a prévia pula (aquele pedaço já recusa sozinho no motor, outra frase).
3. *(Este item dizia: "O `saiuDaOrigemPorItem` da prévia passa a ser o **simulado**: para cada item com `saiDaOrigem`, a soma dos pedaços com
   origem". **Estava errado — não muda nada:** a guarda do item que sai da origem guardada vale por `parteQueFicaPorItem` (fixo antes das
   passadas), porque `parte` é sempre número (`Math.min(parteDaOrigem(item), pendenteSep)`); o `saiu` nunca é lido para ele. Achado da Fase 2,
   conferido no código; o item não entrou.)*
4. Continua: só o primeiro pedaço automático do material; a padrão lida antes das fatias (régua da 207: com ela livre, nenhuma leitura a mais);
   fora série, controle de lote e `partesPreferidas` ('2p').

**Por que a simulação é exata:** com origem estrita (`origemEstrita`, endereço, sem lote) o motor confere que a linha (endereço, sem lote) cobre
e o claim começa por ela (`claimSaldoSemLote` ordena a preferida primeiro) — tira exatamente a quantidade daquela linha. As baixas de outros
materiais não mexem nas linhas de Y; as guardas (`origem_separacao_id`) só mudam no `finally`; tudo sob as duas travas.

**Descartado:** recusar sempre que a padrão estiver bloqueada e o material tiver pedaço automático — recusaria o RN-277.04c (200 hoje).

## Tasks

- [x] **T1** — cenários RN-278.01 a .03 no `entregaComPadraoBloqueada.api.test.js`; vermelho sobre HEAD em .01 e .02 (medido na Fase 0);
  RN-278.04 acrescentado pela Fase 2 (sonda S2 do revisor) — `ac9f04a1`.
- [x] **T2** — o conserto acima, sem o item 3 (ver Divergências) — `ac9f04a1`. Controle positivo sobre a versão final: (s1) voltar a pular o
  material com origem → RN-278.01/.02 vermelhos (a asserção "nada baixado"); (s2) sem o desconto das linhas (`tiradoPorLoc` undefined) →
  RN-277.04c e RN-278.04 vermelhos (`400 !== 200`, a recusa nova), e .01/.02 também. Âncora contada (1), cópia no scratchpad, md5 de volta ao
  do conserto (`2f343803…`). Vizinhos (145 arquivos de entrega/separação/guarda/prateleira/padrão/série/lote): saída 0.
- [x] **T3** — Fase 2 (revisor fresco, sobre o plano e o código, com sondas) e Fase 5 (outro revisor fresco, adversarial, antes × depois
  executado) — achados abaixo; o RN-278.05 entrou pela Fase 5 — `d88ddf44`.
- [x] **T4** — fechamento (`fechar-etapa`, sem 7½ e 8) — o commit de fechamento.

## Pontos de atenção

- A ordem das passadas (0, 1, '2p', 2): o primeiro automático de Y roda depois de **todas** as passadas 0/1 de todos os itens, e o '2p' de
  outro material não mexe em Y.
- A régua da 207 (`entregaGuardaSemLote`) conta as leituras das fatias: com a padrão livre, nenhuma leitura a mais.
- A ordem das travas não muda (a prévia roda dentro das duas, só lê).

## Fase 2 (revisão do plano, revisor fresco, 30/11)

Sem defeito reproduzido. 1. **A simulação é exata** no que cobre: linha (endereço, sem lote) única (`idx_saldo_almox_chave`), o claim começa
pela origem; só lote, endereço com lote, '2p', série e controle de lote ficam de fora; absorver negativos só no AJUSTE; reservas não mexem nas
linhas. 2. **O item 3 do conserto (saiu simulado) não muda nada** — `parte` é sempre número e a guarda do item que sai da origem guardada vale
por `parteQueFicaPorItem` (conferido no código; o item não entrou). 3. Sonda S2 ("Sai de" A01 + automático que sai por fatias depois): 200, e
sem o desconto recusaria → virou o RN-278.04. 4. Nenhuma recusa nova achada (permite negativo, linha sem endereço, "Sai de" pela padrão ou por
prateleira bloqueada — essas já recusam antes, pela conferência de sempre).

## Fase 5 (revisor fresco, adversarial, 30/11; antes × depois executado por `require.cache`)

1. **[sem achado] Recusa nova:** 12 cenários (dois "Sai de" em endereços diferentes, no mesmo endereço, na guarda; item separado com origem;
   fracionário; empate na ordem do claim; permite negativo; linha sem endereço; duas rodadas de separação; soma que não cobre) — mesmo status
   antes e depois; os que recusavam tarde passam a recusar com nada baixado (c2, c5, c7b).
2. **[menor → registrado, D (278) 2]** Recusa ainda tardia, igual antes e depois: Y com P01 5 (2 guardadas), A01 1, B01 1 e 1 numa linha sem
   endereço; "Sai de" B01 1, automático 4, automático 1 → 400 com `[1, 4, 0]` entregues. A prévia só confere o **primeiro** pedaço automático
   do material (da 277); aqui ele sai por fatias e o segundo vai ao motor sem endereço. Vira a próxima tarefa.
3. **[importante → consertado no teste]** Sabotagens que a suíte não pegava: (sab2) a soma por endereço trocada por 0 → uma recusa nova (c10:
   400 `[0, 0, 0]` contra 200) que nenhum teste via → **RN-278.05** (`d88ddf44`), agora vermelho com sab2. (sab1) tirar a conferência "o Sai de
   cobre a linha" → nada cai: é **inalcançável** (a conferência anterior da entrega já recusa o "Sai de" que não cobre, c8/c11) — mantida como
   forma segura, declarada. (sab3) tirar a exclusão do "Sai de" com lote → nada cai; não montado (material sem controle de lote com "Sai de" com
   lote é raro) — declarado aqui.

## Divergências do plano

- O item 3 do conserto (saiu simulado) não entrou — estava errado como premissa (Fase 2), corrigido à vista no texto de cima.
- RN-278.04 (Fase 2) e RN-278.05 (Fase 5) acrescentados ao teste.

## Próxima tarefa detalhada

**D (278) 2 — o segundo pedaço automático do mesmo material, com a padrão bloqueada: a recusa ainda vem depois de baixar** (~1h, motor; a mesma
classe do C561/C562, recusa que move estoque). Cenário (Fase 5 desta etapa, item 2, reproduzido igual antes e depois): Y sem controle de lote,
padrão PB bloqueada, P01 5 (2 guardadas por outra requisição), A01 1, B01 1, 1 numa linha sem endereço; requisição com Y 1 **Sai de** B01, Y 4
no automático, Y 1 no automático → 400 `"<Y>: Localização PB está bloqueada"` com `[1, 4, 0]`. Caminho: (1) reproduzir no
`entregaComPadraoBloqueada.api.test.js`; (2) na prévia, depois do primeiro automático que sai por fatias, continuar a simulação para os
seguintes do material: somar ao `tiradoPorLoc` as fatias que o primeiro tira (o que `fatiasSemLoteParaOAutomatico` devolve) e ler as fatias do
seguinte com isso — conferir a padrão no primeiro que der `null`. Pontos de atenção: a fatia **com** endereço não descontada pelo motor da linha
certa só se for origem estrita (é: `enderecoDaFatia` → `origemEstrita`); a guarda que conta não muda (`parteQueFicaPorItem` fixo); a régua da
207 (`entregaGuardaSemLote` conta as leituras — só ler com a padrão bloqueada); RN-277.04c, RN-278.04 e .05 têm de continuar 200. Contrato:
`PUT /api/almoxarifado/requisicoes/:id/entregar`, a frase do motor com o nome do material. Alternativas: **D (278) 1** (Sai de com lote, só
lote, '2p' — não medido se acontece) e **D (275) 1**.

- **Item 24 da estimativa de 23/11 (série e etiqueta obrigatórios) ainda depende de resposta** — não comece sem ela.
- **O que já está pronto e não reabre:** a prévia da padrão bloqueada com "Sai de" sem lote (esta etapa, `ac9f04a1`, `d88ddf44`).

## Verificação (medida, sobre `d88ddf44` — o fechamento só mexe em documentos)

- `npm run test:api` (sozinho, `NODE_OPTIONS=--max-old-space-size=4096`, depois do último conserto): **691/695 arquivos OK**. Os 4 que falham
  são de proposta, de outra máquina: `propostaBilingueTemplate` e `propostaPdfExigeLogin` (já conhecidos) e **dois novos para esta máquina**,
  `listasNotificacoesPortao` (a régua de quem cita `/clientes` no client acha `proposta/SeletorCliente.js`) e `propostaModeloPortao` (6 rotas
  das listas, esperava 5) — os dois vêm de `58eaf1b1`/`3e3424ca` (mandoxxdev, 27/11, a busca do cliente na proposta); nada em `client/`,
  `server/routes` nem `index.js` mudou desde `54d62bf7`. Não consertados aqui (área da outra máquina). `entregaComPadraoBloqueada` 12/0.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` **4/0**, `test:safealter` **3/0**, `test:sqlite` **16/0** (rodados
  sobre `ac9f04a1`; o `d88ddf44` só acrescenta um cenário ao teste de API).
- Vizinhos de entrega/separação/guarda/prateleira/padrão/série/lote (145 arquivos) sobre o conserto: saída 0.
- Jest da tela e build: **não rodados** — o client não mudou.
- Nenhum clique no navegador (F (278)).

## Retro (4 números)

- Rodadas de correção até verde: 1 (o conserto passou de primeira; a Fase 5 acrescentou um teste, sem mudar código).
- Achados: Fase 2 — 1 premissa errada do plano (o saiu simulado, sem efeito), 1 sonda que virou teste; Fase 5 — 1 lacuna de teste real
  (RN-278.05), 1 recusa tardia anterior (D (278) 2, a próxima), 2 sabotagens sem vermelho declaradas (uma inalcançável, uma rara). Ruído: 0.
- Paralelismo: a Fase 2 rodou enquanto o conserto era escrito; a Fase 5 enquanto a documentação era escrita; o `test:api` sozinho.
- Defeito que escapou: (preencher na etapa seguinte). Da 277: nenhum novo — o C562 já era conhecido.
