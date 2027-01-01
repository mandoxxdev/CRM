# Etapa 391 — Os ultimos numeros da separacao: a origem sem lote com outras prateleiras e dois itens do mesmo material

> Estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_separacao-ultimos-numeros.md` (itens 1 e 2, 1h15 cada), commit `32ba984a`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. Fontes (letra D): **(389) 2** e **(390) 2** (a "Proxima tarefa detalhada" do plano
> da 390, itens 1 e 2).
> **Fatia visivel:** sim, nas duas — na **Fila de Separacao** e no detalhe da requisicao, o numero "para entregar" com a padrao bloqueada. Nenhuma
> frase nova: a entrega ja recusava antes de baixar.

## Fase 0 — medido pela rota

- **D (389) 2 reproduzido:** sonda nova `sonda391a.js` (scratchpad; a `sonda389b` com a separacao em duas prateleiras — a primeira sem lote quando
  ha, e 80% de chance de outra prateleira), 3 sementes x 150, 690 itens, 75 deles com origem sem lote + '2p'. Sobre `32ba984a`: o detalhe acima do
  que a entrega aceita para o item sozinho em **18** itens (17 deste caso), a Fila do item sozinho em **8**; nenhum abaixo. No teste: RN-391.01/.02
  vermelhos pelo numero (3, esperado 1).
- **D (390) 2 reproduzido:** a `sonda389b` sobre `ea70b3b7`: os numeros da Fila juntos recusados em **2** de 59 requisicoes com dois itens positivos
  (semente 3, cenarios 47 e 83). No teste: RN-391.05/.08 vermelhos (Fila 1 e 1; 1 e 2), e o .07 pelo campo da ordem (nao vinha).

**Causas:** (a) `tetoAteABloqueada`, com partes ('2p'), fazia `if (parte > Q.QTD_FOLGA && !item.lote_separacao_id) return null;` antes ate da
conferencia da origem bloqueada; e, com a origem bloqueada, o teto so via os lotes (`cabeNumaBaixaAteABloqueada`), null sem lote so na bloqueada.
(b) o teto de cada irmao e o dele sozinho (null quando a caixa passa inteira, B1936) — a soma dos irmaos so era conferida nos materiais que a
simulacao da 283 alcanca (`dividirAteABloqueadaNaFila`), e a Fila nunca passava pela previa.

## Decisoes (letra B)

- **B1937** (D (389) 2) — (1) origem sem lote livre: tira o `return null` e poe o par (endereco, sem lote) no `tiradoPar` (`loc|null`, a chave de
  `simularOutrasPrateleiras`), como a porta desde a B1933; o teto fica `parte + doisP + cabe` (so com lote so na bloqueada limitando, como a origem
  num lote). (2) origem sem lote bloqueada (o item vai todo no automatico, a janela manda `origem_automatica`, sem partes): quando
  `tetoDoAutomaticoComAPadraoBloqueada` nao e null (a porta barata: a padrao recusa, saldo sem lote, sem negativo), o teto e `tetoPelaPreviaDaJanela`.
  **Descartado:** a conta da B1934 no (2) — medido: 1 item abaixo (RN-391.04: a conta solta a guarda do item; no automatico a guarda da origem fica
  enquanto a troca e 0 e o claim sem lote a leva -> fatias da 207 -> a entrega aceita 1, a conta dava 0). **Nao mexido:** a origem num lote bloqueada
  com '2p' (tentado: a conta la nao mudou nenhum numero da sonda; sem caso, revertido antes do commit).
- **B1938** (D (390) 2) — `irmaosNaPadraoBloqueada` (material com lote, sem serie, >= 2 positivos, sem '2p', sem origem num lote, as condicoes da
  B1934) e `conferirIrmaosNaFilaPelaPrevia` (a `ajustarNaOrdemPelaPrevia` da 287 sobre os numeros da Fila, com `origem_automatica` para a origem
  bloqueada ou inativa). No detalhe, esses materiais entram nos `simulados` de `anotarEntregavelNaOrdem` (recebem `saldo_entregavel_na_ordem`,
  conferido pela mesma previa). **Descartado:** o teto do material com os degraus somados na ordem (a conta) — a guarda que fica depende da
  quantidade (a troca da 196), o mesmo motivo da B1937; e incluir os materiais com '2p' (a nota da 287 os deixa fora da previa da ordem; nao medido
  com a porta de hoje — D (391) 2).

## Regras de negocio (teste `server/tests/api/entregaUltimosNumeros391.api.test.js`)

Frase de toda recusa: a do motor com o nome do material — *"⟨material⟩: Localização ⟨código⟩ está bloqueada"* (400), **antes** de qualquer baixa.

- **RN-391.01** — A 3 e P 3 sem lote, L2 3 so em B; item de 3 separado de A 1 (origem) e de P 2 (parte); P e B bloqueadas: detalhe e Fila **1** (antes
  3); 2 -> 400 *"… B …"* antes; 1 -> 200 `[A 1]`.
- **RN-391.02** — A 2, B 3 e P 2 sem lote, L1 1 em A; item de 3 separado de P 2 (origem) e de A — L1 1; P bloqueada: **1** (antes 3); 2 (automatico)
  -> 400 antes; 1 -> 200 `[L1 1]`.
- **RN-391.03** (controle) — o mesmo com P livre: **3**, e a caixa sai `[P 2, A L1 1]`.
- **RN-391.04** (controle) — B 3 e P 1 sem lote, L2 1 em X guardado por outra requisicao; item de 2 separado de P 1 e de B 1; P bloqueada: **1** (a
  conta dava 0); 2 -> 400 antes; 1 -> 200 `[B 1]`.
- **RN-391.05** — A 2 (1 guardado por outra requisicao) e C 3 sem lote, L2 1 em C; dois itens de 1 sem origem; P bloqueada: detalhe 1 e 1, na ordem
  **1 e 0**, Fila **1 e 0** (antes 1 e 1); os dois -> 400 antes; o primeiro -> 200 `[L2 1]`.
- **RN-391.06** (controle) — o mesmo com P livre: o campo da ordem nao vem, Fila 1 e 1, os dois saem.
- **RN-391.07** (controle) — L2 2: com P bloqueada, na ordem e Fila 1 e 1, os dois saem do L2.
- **RN-391.08** — L1 2 em X, P 3 sem lote (1 guardado por outra requisicao); item 1 de 1 separado de P, item 2 de 2 sem origem; P bloqueada: Fila
  **1 e 1** (antes 1 e 2); 1 + 2 -> 400 antes; 1 + 1 -> 200 `[L1 1, L1 1]`.

## Contrato (congelado, sem campo novo)

- `GET /api/almoxarifado/fila-separacao` (`entregavel`) e `GET /api/almoxarifado/requisicoes/:id` (`quantidade_entregavel`,
  `saldo_entregavel_lote`, `saldo_entregavel_na_ordem`) — mudam de valor nos dois casos; `saldo_entregavel_na_ordem` passa a vir tambem nos
  materiais da B1938 (campo que ja existia). Com a padrao livre, nada muda.
- `PUT /api/almoxarifado/requisicoes/:id/entregar` e `requisitionService.previaDaEntrega` — nao mudam.

## Travas

So le. O teto e a conferencia dos irmaos rodam no GET do detalhe e da Fila, sem trava (quem entrega confere de novo sob as duas travas). As
previas sao `entregarSemTrava` em modo `simular`. Nenhuma trava nova, nenhuma gravacao nova.

## Tasks (todas `tronco`: o mesmo motor da entrega)

- [x] **T1** (`ea70b3b7`) — D (389) 2: teste vermelho (RN-391.01/.02), conserto (B1937), controle positivo (5 sabotagens, 3 vermelhas), sonda antes
  × depois, vizinhos 63/63.
- [x] **T2** (`f899f551`) — D (390) 2: teste vermelho (RN-391.05/.07/.08), conserto (B1938), controle positivo (4 sabotagens), sonda antes × depois,
  vizinhos 63/63.
- [x] **T3** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Resultado

- Teste: 8/8 (`entregaUltimosNumeros391`). Sobre `32ba984a` .01 .02 vermelhos (o numero); sobre `ea70b3b7` .05 .07 .08 vermelhos (numero / campo).
- Sabotagens (ancora contada, copia no scratchpad, md5 de volta ao pos-conserto): o `return null` de volta -> .01 .02 .04; sem o ramo da previa ->
  .02 .04; a conta no lugar da previa -> .04 (0); sem a Fila -> .05 .08; sem o detalhe -> .05 .07; sem a `origem_automatica` -> .08 (0 e 2); a padrao
  livre entrando -> .06. **Nada caia** (declarado, por desenho): a chave `loc|null` trocada por `Number(null)` (so pesa com outra prateleira no
  mesmo par da origem, que a separacao junta na origem) e a porta da conta antes da previa (so poupa previas; a previa e exata).
- **Sonda da T1** (`sonda391a`, 690 itens): detalhe acima do aceito 18 -> 13 (so o `tiradoPar`) -> 3 (com a previa na origem bloqueada); Fila 8 -> 1;
  **nenhum abaixo**. Uma versao intermediaria (a conta da B1934 no lugar da previa, e tambem na origem num lote) deu 1 abaixo (RN-391.04) —
  trocada antes do commit. A `sonda389b` (449 itens) saiu **identica** byte a byte.
- **Sonda da T2**: `sonda389b` — juntos recusados 2/59 -> 0/58; so os 2 numeros desses casos mudaram (a Fila do item 2 baixou, o que a entrega
  junto pede); nenhum numero de item sozinho acima ou abaixo do aceito. `sonda391a` — juntos recusados 15 -> 13 (os 13 com '2p'); sem mudanca no
  detalhe.
- Vizinhos (entrega, Fila, detalhe — 63 arquivos, o 391 incluido): 63/63 depois da T1 e depois da T2.
- **Divergencia do processo:** sem Fase 2 e Fase 5 com revisor fresco (pedido: sem agentes, maquina com pouca memoria); no lugar, as sondas antes ×
  depois pela rota. Nao foi rodada a suite inteira nem o Jest do client (o usuario roda).
- **Divergencia do plano da 390:** o caminho "o teto pode seguir a mesma simulacao" resolveu so a origem livre; a maioria dos casos medidos (origem
  na propria padrao bloqueada) pediu a previa. Para a D (390) 2 seguiu-se o caminho "a divisao da Fila conferida pela previa so nesses materiais".
- **Retro:** rodadas de correcao ate verde 1 (T1: a conta no ramo da origem bloqueada deu 1 abaixo — trocada pela previa); achados de revisao:
  nenhuma revisao fresca; paralelismo: nenhum galho; defeito que escapou da 390: nenhum novo (as D (389) 2 e D (390) 2 estavam declaradas).

## Pontos de atencao

- O custo: a previa roda so nos dois recortes (origem sem lote bloqueada com '2p' e a porta barata dizendo que a padrao recusa; irmaos da B1938).
  A Fila lista muitas requisicoes — numa base grande com a padrao bloqueada por muito tempo, medir o tempo do `GET /fila-separacao` (D (371) 3).
- `origemQueAJanelaNaoOferece` na Fila le `origem_separacao_bloqueada` dos objetos montados em `conferirIrmaosNaFilaPelaPrevia` (consulta propria);
  os outros sinais (lote impedido, peca presa) so valem para origem num lote — por isso o recorte exclui origem num lote.

## Proxima tarefa detalhada

Feature 05 continua 🟡. Pela ordem:

1. **D (390) 1** — o ramo do saldo negativo (325/368, `autoPelaPadrao` em `entregarSemTrava`) com '2p': a mesma condicao
   `partesPreferidas -> nao exata` que a B1935 tirou do ramo sem negativo. Escrever antes a sonda da entrega (a `sonda389a` do scratchpad) com
   `permite_saldo_negativo = 1` no material e itens de duas prateleiras; medir se alguma recusa vem depois de baixar. Contrato:
   `PUT /requisicoes/:id/entregar`, sem mudanca de forma (a recusa antes de qualquer baixa). Ponto de atencao: no saldo negativo o resto vai ao motor
   sem endereco e a padrao e conferida (293/325).
2. **D (391) 1** — a origem sem lote **livre** com '2p' e nenhum lote so na bloqueada limitando (`cabe` null em `tetoAteABloqueada`): 2 em 690 na
   `sonda391a` (semente 1 n=46, semente 3 n=60 — os dois sem lote nenhum). Caminho possivel: com `cabe` null e a porta barata
   (`tetoDoAutomaticoComAPadraoBloqueada`) dizendo que a padrao recusa, a previa do item sozinho sem `origem_automatica` (o teto da janela com a
   origem livre). Contrato: `GET /fila-separacao` e `GET /requisicoes/:id`, sem campo novo.
3. **D (391) 2** — irmaos com '2p' juntos recusados (13 em 116 na `sonda391a`): medir se a previa da porta de hoje cobre a '2p' (desde 288/389/390
   a porta a simula) antes de tirar a exclusao de `irmaosNaPadraoBloqueada`.
4. Depois, as D (371) 2 (fracao) e 3 (custo das previas) e as de 287/288/365/366/368/369.
