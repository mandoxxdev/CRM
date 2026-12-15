# Etapa 369 — O numero da janela de entrega e as series que ela deixa marcar

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_recusar-antes-e-numero-da-janela` (itens 3 e 4, 1h15 cada), commit `2106360b`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. Fontes (letra D): **(283) 1**, **(285) 1**, **(288) 3** (o numero) e **(365) 2** (as
> series no mesmo item, a "proxima tarefa detalhada" do plano da 366) — e, da Etapa 368, a parte de tela da **(326) 1**.
> **Fatia visivel:** sim — na janela **Completar Entrega**, as series apagadas com o motivo ao lado e uma frase nova; no detalhe e na Fila, o
> numero de "para entregar" do item separado de uma prateleira que foi bloqueada.

## Fase 0 — medido (sobre o codigo da Etapa 368, ainda nao commitado)

- **D (283) 1 / D (288) 3 nao reproduzidos.** A parte automatica dividida em duas saidas (a reserva e o que passa dela): sonda pela rota com
  reserva 0, 1 e 2 em tres montagens (L1 A 1 + X 1, L2 B 1 + Y 1 com X/Y bloqueadas; L1 A 2, L2 so na X, L3 B 1; L1 A 1 + X 2, L2 B 2) — o
  numero do detalhe e da Fila foi aceito pela entrega em todas (9/9). Sonda aleatoria (sementes 369, 7 e 11: 297 requisicoes com 1 ou 2 itens,
  reservas aleatorias, guarda de outra requisicao, separacao de uma prateleira, X/Y bloqueadas): a unica divergencia era a da D (285) 1 abaixo.
  **Por que deixou de acontecer:** desde a Etapa 365 (B1806) cada saida automatica cede de um lote so a parte fora das prateleiras bloqueadas
  (`dividirPorLotes`, `semBloqueada`) — duas saidas seguidas tiram o mesmo que uma. A D (283) 1 foi medida na 283, antes disso. Registrado na
  letra D/F como nao reproduzido, com os cenarios.
- **D (285) 1 reproduzido (RN-369.01..03).** O item separado de uma prateleira que foi **bloqueada** depois: a janela manda o item no automatico
  (C570), mas o numero contava "a parte sai da origem". Lote so em X (bloqueada) → detalhe e Fila **1**, a entrega (como a janela manda) **400**;
  com o resto do lote guardado por outra requisicao → **1**, 400; X 2 (L1) e A 1 (L2), item de 2 → **2**, a entrega de 2 recusa e a de 1 passa.
  A regra certa ja existia desde a 365 (RN-365.08), so para o item separado de varias prateleiras.
- **D (365) 2 reproduzido pela tela (RN-369.07/.08):** item de 2, L1 com 1 livre e 1 numa bloqueada — a janela deixava marcar SA e SB no mesmo
  item (`desabilitadas(1)` = `[]` depois de marcar SA; esperado `[102]`); a entrega recusa no Confirmar (RN-326.03 reescrita na 365).
- **D (326) 1 reproduzido pela tela (RN-369.05/.06):** o item acima com **Sai de** A-01 — L1 ou com a parte da separacao em (A-01, L1) nao apagava
  a serie do L1 no item de baixo (`desabilitadas(2)` = `[101]`, esperado `[101, 102]`); a entrega ja recusava antes de baixar (Etapa 368,
  RN-368.12). Sobre o HEAD da janela: 4 de 5 cenarios novos vermelhos (o .09, controle, verde).

## Decisoes (letra B)

- **B1813** (D (285) 1) — o teto do item (detalhe e Fila, `tetoAteABloqueada`) com a prateleira da separacao bloqueada ou inativa e o do item todo
  no automatico, tambem para o item **sem** outras prateleiras (a regra da 365). Quando nenhum lote da fila tem peca na bloqueada (o lote so na
  bloqueada saiu da fila porque o livre dele e guarda de outra caixa), o teto e o que os lotes dao fora dela — **so** quando o material nao tem
  saldo sem lote (o automatico alcancaria a linha sem lote: o numero fica o de antes, RN-369.04). **Descartado:** conferir o numero de cada item
  pela previa da entrega (a 287 so o faz para dois itens do mesmo material; uma previa por item a cada abertura do detalhe custa leituras).
- **B1814** (D (326) 1 e D (365) 2) — a janela conta no livre do lote das series: (1) o item acima com **Sai de** num endereco do lote (a
  quantidade dele) ou com a parte da separacao no lote (a parte; a quantidade toda quando todas as series marcadas dele sao do lote); (2) no
  **proprio** item, as outras series do lote marcadas nele. Rotulo novo *" · lote L1 — o que está em prateleira livre já sai por outra série
  deste item: não sai"* e a frase *"Este item já tem marcadas todas as séries que o lote tem em prateleira livre: o resto do lote está em
  prateleira bloqueada. Escolha as outras séries de outro lote."*. A planejada escolhida no **Sai de** conta como a parte (a conta menor —
  nunca apaga o que a entrega aceitaria). **Descartado:** contar o **Sai de** escolhido numa prateleira bloqueada como "nao tira" (a entrega
  recusa esse "Sai de" de qualquer jeito); rota de previa por marcacao (a 326 ja descartou).

## Regras de negocio

Servidor (`server/tests/api/entregaNumeroDaJanela369.api.test.js`), material com lote, sem saldo negativo; a "janela" e a entrega com
`origem_automatica: true` (o que a tela manda com a prateleira da separacao bloqueada):

- **RN-369.01** — L1 so em X (2); item de 1 separado de (X, L1). X livre: detalhe 1, Fila 1 (controle). X bloqueada: detalhe 0, teto 0, Fila 0;
  a entrega de 1 → 400.
- **RN-369.02** — o mesmo com X 3 e 1 guardado por outra requisicao: 0, 0, 0; a entrega de 1 → 400.
- **RN-369.03** — X 2 (L1), A 1 (L2); item de 2 separado de (X, L1), X bloqueada: 1, 1, 1; a entrega de 2 → 400; a de 1 → 200.
- **RN-369.04** (controle) — o .02 com 1 sem lote em B: o numero e o de antes (1) e a entrega de 1 → 200.
- **RN-369.04b** (Fase 5) — L1 2 so na X bloqueada + 2 sem lote na padrao livre, item de 2: o numero nao cai a 0 (a entrega de 1 → 200).

Tela (`client/src/components/almoxarifado/RequisicoesEntregaSerieDoLoteSaiDeEMesmoItem.test.js`), L1 com SA (livre 1 de 2) e SB, L2 com S1/S2:

- **RN-369.05** — item 1 com **Sai de** A-01 — L1 e SA: no item 2 SA e SB apagadas, SB com *" · lote L1 — o que está em prateleira livre já sai
  por um item acima: não sai"* e a frase da 326; com o **Sai de** C-03 — L2 e S1, nada do L1 apagado.
- **RN-369.06** — item 1 separado de (A-01, L1), a parte 1, com SA: no item 2 SB apagada com o mesmo rotulo.
- **RN-369.07** — um item de 2: marcada SA, SB apagada com o rotulo novo e a frase nova; S1 nao; desmarcada SA, nada apagado.
- **RN-369.08** — com livre 2 as duas series do L1 cabem no mesmo item (Confirmar liberado); com livre 1 a segunda vem apagada e o Confirmar fica
  travado.
- **RN-369.09** (controle) — livre que sobra (2 de 3), sem peca bloqueada, sem o campo: nada apagado no mesmo item.
- **RN-326.04** continua: no item que ja tem a quantidade, as outras series vem apagadas **sem** rotulo (o rotulo novo so aparece no item que
  ainda precisa de series, ou na marcada a mais).

## Contrato

- `GET /api/almoxarifado/requisicoes/:id` e `GET /api/almoxarifado/fila-separacao` — sem campo novo; `quantidade_entregavel`,
  `saldo_entregavel_lote` e o `entregavel` da Fila mudam de valor no caso acima.
- `PUT /requisicoes/:id/entregar` — sem mudanca.

## Tasks

- [x] **T1 (tronco, servidor)** (`fbd92ef4`) — teto do item com a origem bloqueada (B1813), teste, controle positivo.
- [x] **T2 (galho, tela)** (`fbd92ef4`) — a janela conta o "Sai de", a parte da separacao e as series do proprio item (B1814), teste Jest, controle positivo.
- [x] **T3** — vizinhos, revisao (Fase 5) e fechamento.

## Pontos de atencao

- O numero e o mesmo no detalhe e na Fila (`tetoDaEntregaPeloLote`): a Fila herda.
- A janela continua conservadora: so apaga quando a recusa e certa; quem decide e a entrega.

## Resultado

- Servidor: 5/5 (`entregaNumeroDaJanela369`); no HEAD, .01 .02 .03 vermelhos. Sabotagens: sem o ramo novo → .01 .02 .03; sem a soma dos lotes → .02;
  sem a condicao do saldo sem lote → .04 (e, depois da Fase 5, a versao anterior derruba o .04b). Tela: 5/5; no HEAD, 4 vermelhos (.05 a .08).
  Sabotagens: o **Sai de** fora da conta → .05; a parte da separacao fora → .06; o mesmo item fora → .07 .08.
- **Pego pela suite antes do commit:** a RN-326.04 (item que ja tem a quantidade: as outras apagadas sem rotulo) ganhou o rotulo novo na primeira
  versao — o rotulo 'item' so aparece no item que ainda precisa de series ou na marcada a mais.
- **Divergencia do plano:** sem revisao do plano separada (Fase 2); um revisor fresco so, na Fase 5, sobre codigo e testes.
- **Fase 5 (revisor fresco, 190 cenarios pela rota, antes × depois):** (1) **regressao, reproduzida e corrigida:** L0 2 so na X bloqueada + 2
  sem lote na padrao livre — o numero caia a 0 e a entrega aceitava 1 (o saldo sem lote so era conferido quando a conta dava null; dava 0).
  Agora o ramo novo so roda sem saldo sem lote no material (RN-369.04b). (2) **Nao resolvido, igual antes:** com saldo sem lote o numero de antes
  ainda pode prometer o que a entrega recusa (o lote guardado por outra requisicao numa prateleira livre; a padrao tambem bloqueada) — D (369) 1.
  (3) **Nao reproduzido:** a janela apagaria a serie de baixo quando o item de cima, separado do L1, marca series de outro lote (regra K1 da
  196) — com o par planejado no **Sai de** a janela so oferece series do L1, e escolhendo "automatico" o item sai da parte planejada; tentado em
  Jest com a caixa de 2 e a parte 1 (passa com e sem o conserto sugerido) — o conserto foi retirado (codigo sem teste que o derrube). (4) Sem
  teste: prateleira **inativa**, dois itens do mesmo material separados da X bloqueada (`dividirAteABloqueadaNaFila` ainda conta a parte como
  saindo da origem) — D (369) 5.

## Proxima tarefa detalhada

A D (368) 2 (a guarda sem lote na B1812; plano da 368, "Proxima tarefa detalhada"). Depois, a D (369) 5: `dividirAteABloqueadaNaFila` com dois
itens do mesmo material separados de uma prateleira que foi bloqueada — a Fila (o que sai junto) ainda conta a parte de cada um como saindo da
origem. Contrato: `GET /fila-separacao` (`entregavel`), sem campo novo. Ponto de atencao: o numero so diminui (`ajustarNaOrdemPelaPrevia`).
