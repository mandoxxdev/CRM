# Etapa 394 — A fracao e a janela do irmao

> Estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_resto-da-semana.md` (itens 6 a 9). Feature `specs/modulo-almoxarifado/05-separacao-picking`.
> Fontes (letra D): **(287) 1**, **(369)**, **(371) 2** e **(366) 1 a 5** (a "Proxima tarefa detalhada" do plano da 393).
> **Fatia visivel:** sim — o numero "para entregar" de material em fracao no detalhe e na Fila, e o rotulo/limite do "Sai de" na janela de entrega.
> Nenhuma frase nova: a entrega ja recusava antes de baixar (a E1 da 200 com "outra peca desta requisicao").

## Fase 0 — medido pela rota (antes de prometer)

- **Item 6, D (287) 1 — NAO reproduzido.** Sondas novas `sonda394a.js` (sementes 1-3, 100 cada) e `sonda394b.js` (sementes 4-5, 150 cada) no
  scratchpad: segunda rodada com lote em prateleira bloqueada. Numeros da Fila recusados juntos: **0 de 550**. Toda diferenca para o
  `saldo_entregavel_na_ordem` do detalhe vem do "alem da caixa" (o detalhe deixa entregar alem da caixa na segunda rodada, B477; a Fila, por desenho,
  conta so a caixa): diferenca sem "alem" = 0. Controle positivo: sem `dividirAteABloqueadaNaFila`, juntos recusados 1. Sem codigo.
- **Item 7, D (369) — NAO reproduzido.** (1) `sonda391a` sobre o HEAD: 690 itens, 84 do caso (origem bloqueada + saldo sem lote em material com
  lote): 0 acima, 0 abaixo (os 3 acima sao os sabidos da D (391) 1 e 3). (3) Sonda de tela temporaria (Jest, apagada): com a planejada escolhida no
  "Sai de" e sem serie marcada o Confirmar ja vem travado; marcadas as series (todas do L1), `todasDoLote` conta a quantidade inteira, a opcao SB de
  baixo vem acinzentada com o rotulo "acima" e o Confirmar segue travado. A conta menor nao chega ao Confirmar. Sem codigo.
- **Item 8, D (371) 2 — reproduzido.** `fr.js`/`sonda394f.js` (kg, multiplos de 0,5, 555 itens): abaixo do aceito **3** (a Fila sozinha 1), acima
  5 (os ja sabidos). No teste: RN-394.01/.02 vermelhos (0; [1, 0]).
- **Item 9, D (366) 1 e 4 — reproduzido** nos cenarios montados (RN-394.04/.05 vermelhos; a tela: Expected 1, Received 3). A sonda aleatoria do
  "Sai de" (`sonda394s.js`, 197 entregas, 83 recusas) nao e sensivel: zerar `guardaDosIrmaosNoPar` nao muda nada nela — a medida sao os cenarios.

## Decisoes (letra B)

- **B1946** (D (371) 2) — `casasDaBusca(db, materialId, ...valores)`: o maximo de casas (ate 6) das quantidades do material — `estoque_saldo`,
  fisico, reservado, bloqueado, em inspecao, reservas, caixa/entregue/parte da origem dos itens vivos e partes — e dos valores passados. Usada em
  `tetoPelaPreviaDaJanela` (B1816) e `ajustarNaOrdemPelaPrevia` (287). **Descartado:** bisseccao sempre em 6 casas (0,999999 onde a entrega aceita
  tudo abaixo de 1) e as casas pela unidade.
- **B1947** (D (366) 1) — `guardaDosIrmaosNoPar(..., pedidoNoPar, outroLugar)`: para o irmao que sai nesta entrega de um "Sai de" (entrada nao
  planejada, com origem) que nao e o par de c nem a origem dele, `sai = min(q, caixa)`; a parte de `partesEfetivas` igual ao par do "Sai de" dele
  encolhe primeiro; depois `partesEfetivas({...i, entregue + sai})` (a regra da 270: o que nao tem prateleira, depois as partes da ultima para a
  primeira). **Descartado:** a parte inteira (B1807, recusa a mais) e a primeira versao (so a regra da 270, sem a parte do proprio "Sai de") —
  aceitaria tirar de B o que ficava guardado (RN-394.05b).
- **B1948** (D (366) 4) — tela: `partesDoItemNoPar` entra em `irmaosNoPar` (o "N desta" do rotulo) e `partesQueFicamNoPar(j, valor, quantidades,
  origens)` no `noPar` de `limiteDaOrigemNaEntrega` — a mesma conta da B1947 com o digitado. **Descartado:** a janela sem as partes (a opcao
  prometia o que a entrega recusa).

## Regras de negocio

Servidor (`server/tests/api/entregaFracaoEJanelaDoIrmao394.api.test.js`, unidade kg):

- **RN-394.01** — 0,5 sem lote em PB, L1 1 em PX e 0,5 em PA (guardado por outra requisicao); caixa de 1 de PX/L1; PX bloqueada: detalhe e Fila
  **0,5**; 0,75 recusado na previa; 0,5 sai (livro `[[null, null, 0.5]]`).
- **RN-394.02** — dois itens de 1 (o RN-391.05 com o L2 1,5): `naOrdem` e Fila **[1, 0.5]**; 1 e 0,75 recusado; 1 e 0,5 sai.
- **RN-394.03** (controle) — o L1 1 em PA livre: 1 e 1; o 1 sai.
- **RN-394.04** — I1 (5: A 3 origem, B 2 parte), I2 (3) "Sai de" B (3 la): I1 entrega 5 de C → **200**.
- **RN-394.05** — I1 entrega 1 de C (sai da B dele, fica 1): I2 B 3 → 400 nada baixado, com *"E394-11: em Z394B-01 há 3 para esta entrega, mas 1
  já está separado dali para outra peça desta requisição; sobra 2, que não cobre a quantidade (3). Escolha outro endereço ou deixe "Qualquer
  endereço (automático)""*; B 2 → 200; depois I1 automatico 4 → A 0, B 0.
- **RN-394.05b** — partes do I1 C (1) e B (2): I1 entrega 1 de C (gasta a parte C dele): I2 B 2 → 400; B 1 → 200; B fica 2; I1 5 → tudo 0.
- **RN-394.06** (controle) — I1 entrega 2 da propria origem A: as 2 de B continuam dele, I2 B 3 recusa.

Tela (`client/src/components/almoxarifado/RequisicoesEntregaPartesDoIrmaoNoPar.test.js`):

- **RN-394.07** — `limiteDaOrigemNaEntrega` de B-01 para o I2: 1, 1, 3, 3, 2, 1, 1 (fora da entrega, automatico, C inteira, etc.).
- **RN-394.07b** — o que nao tem prateleira, a ordem das partes, o mesmo par e a parte do proprio "Sai de" ("dAntes").
- **RN-394.08** — o rotulo de B-01 no I2 contem "2 desta" e "sobra 1"; no I1 (dono), sem "desta".

## Contrato (congelado, sem campo novo)

- `GET /api/almoxarifado/requisicoes/:id` (`saldo_entregavel_na_ordem`, teto da janela) e `GET /api/almoxarifado/fila-separacao` (`entregavel`):
  mudam de valor so no material em fracao cuja busca roda.
- `PUT /api/almoxarifado/requisicoes/:id/entregar` e `requisitionService.previaDaEntrega`: mesma forma; a E1 do caso (c) passa a aceitar o que a
  B1807 recusava a mais. `GET /estoque/:materialId/saldos?requisicao_id=` nao muda (a tela soma as partes dos itens que ja tem).

## Travas

Nenhuma nova. A E1 do caso (c) ja roda sob as duas travas (por requisicao → por material, `comTravaDaRequisicao`); a busca das casas e uma leitura
a mais no GET, sem trava (quem entrega confere de novo).

## Tasks (todas `tronco`: o mesmo motor da entrega)

- [x] **T1** — itens 6 e 7: sondas, controle positivo; nao reproduzidos → D (394) 1 e 2, sem commit de codigo (os prefixos "Segunda rodada:" e
  "Planejada sem lote:" ficam sem commit).
- [x] **T2** (`45b0754c`) — item 8: teste vermelho (RN-394.01/.02), conserto (B1946), sabotagem (sem as casas do material → .01 .02), sonda antes ×
  depois, vizinhos 95/95.
- [x] **T3** (`d3ed72ff`, `ee606905`) — item 9, D (366) 1 e 4: testes vermelhos, conserto servidor (B1947) e tela (B1948), sabotagens, vizinhos.
- [x] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Resultado

- Testes: servidor 7/7 (sobre o HEAD da 393: .01 .02 .04 .05 vermelhos; o .05b, verde no HEAD, ficou vermelho na primeira versao do conserto);
  tela 3/3 (vermelhos no HEAD).
- Sabotagens (ancora contada, copia no scratchpad, md5 de volta a `00c98342`): sem as casas do material → .01 .02; sem o consumo da parte do
  proprio "Sai de" → .05b; `outroLugar` sempre nulo → .04 .05; sem a exclusao da propria origem → .06. Tela: sem as partes no rotulo → .08; sem
  `partesQueFicamNoPar` → .07; sem o consumo da parte propria → .07b; e as demais (S1-S5) na asserção certa. **Nada caia** (declarado): o teste
  `planejada` no `outroLugar` e redundante com a exclusao da propria origem.
- **Sonda da fracao** (555 itens em kg): abaixo 3 → 0 (Fila sozinha 1 → 0); acima 5 → 5 (os ja sabidos). `sonda391a` identica byte a byte nas 3
  sementes.
- Vizinhos: servidor 95/95 depois da T2 e 116/116 na versao final da T3; `Requisicoes*` do cliente 39 arquivos, 507 testes, verdes.
- **Divergencia do processo:** sem revisor fresco (pedido: sem agentes, maquina com pouca memoria); no lugar, sondas e sabotagens. Nao foi rodada
  a suite inteira nem o Jest inteiro (o usuario roda).
- **Retro:** rodadas de correcao ate verde 1 (T3: a primeira versao so gastava da ultima para a primeira, RN-394.05b); achados de revisao: nenhuma
  revisao fresca; paralelismo: nenhum galho; defeito que escapou da 366: nenhum novo (a D (366) 1 e 4 estavam declaradas).

## Pontos de atencao

- `casasDaBusca` faz uma consulta por material por busca; so roda quando a busca roda (recortes da 287 e da 371).
- `partesQueFicamNoPar` (tela) e o `outroLugar` de `guardaDosIrmaosNoPar` (servidor) sao a mesma regra escrita duas vezes: mudar uma pede mudar a
  outra (os testes .05b e .07b sao o par).
- O limite aberto da fracao (a entrega aceita tudo abaixo de N mas nao N) nao tem maximo: o numero fica no passo das casas (D (394) 3).

## Proxima tarefa detalhada

Feature 05 continua 🟡. Itens 10 a 13 da estimativa, pela ordem:

1. **D (390) 1 — saldo negativo com outras prateleiras.** O ramo `autoPelaPadrao` (325/368, em `entregarSemTrava`) com '2p' e peca separada num
   lote: a mesma condicao que a B1935 tirou do ramo sem negativo. Sonda antes (a `sonda389a` com `permite_saldo_negativo = 1` e itens de duas
   prateleiras): medir se alguma recusa vem depois de baixar. Contrato: `PUT /requisicoes/:id/entregar`, sem mudanca de forma (recusa antes de
   qualquer baixa). Atencao: no saldo negativo o resto vai ao motor sem endereco e a padrao e conferida (293/325).
2. **D (370) 2 + D (368)** — a conta pedaco a pedaco da B1811 com so o lote, outra prateleira ou prateleira escolhida sem lote (368 1) e a conta da
   B1815 que so roda quando todo item com prateleira tem prateleira (370 2): medir pela `sonda389a` com esses recortes quantas recusas vem depois de
   baixar antes de escrever. Contrato: o mesmo `PUT .../entregar`.
3. **D (371) 3 — custo das previas.** Medir o tempo de `GET /fila-separacao` e do detalhe numa base com ~60 requisicoes do recorte (padrao
   bloqueada + saldo sem lote + '2p'), contando as chamadas a `entregarSemTrava` em `simular`. Caminho possivel: memo por (material, requisicao)
   dentro do mesmo GET e teto de previas por abertura. Sem mudanca de contrato.
4. **D (288) 1** — dois itens do mesmo material, um de duas prateleiras: a requisicao sem o numero "o que sai junto" (285/287). Medir, antes, se a
   previa da ordem (`ajustarNaOrdemPelaPrevia`) ja cobre a '2p' desde 288/389/390 (a nota da 287 os deixa fora); contrato: `saldo_entregavel_na_ordem`
   passando a vir nesses materiais (campo existente).
