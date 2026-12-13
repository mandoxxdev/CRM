# Almoxarifado — Etapa 341: motivo do cadastro na movimentação rápida da tela de Materiais (feature 01, item aberto dos motivos)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 340, candidata 2 (a candidata 1, o C566 da feature 05, **já estava resolvida** —
> ver Medição). Feature 01 (🟡), checklist dos motivos da Etapa 66 (`specs/modulo-almoxarifado/01-cadastros-materiais/README.md`, linha
> *"motivo do cadastro na v1 (`POST /movimentacoes`, movimentação rápida da tela de Materiais) … continuam texto fixo"*). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-na-movimentacao-rapida.md` (`f816b9bb`, 1h).
> Letra B: **B1718** e **B1719** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **C566 já resolvido.** O plano da 340 mandava "conferir primeiro se as Etapas 284-292 já resolveram". Resolveram: a **Etapa 285**
  (`56625289`, `41c2ed5e`) — o detalhe manda `saldo_entregavel_na_ordem` e a janela de entrega pré-preenche `min(maxEntregaNaTela,
  saldo_entregavel_na_ordem)`; a 287 (`3e3f6e14`) refinou pela prévia da própria porta. O bloco da 285 na spec 05 diz *"C566"* no título e a
  letra B registra *"C566 resolvido"* (B1673), mas o item `[ ] Fora (C566, a próxima)` do bloco da **Etapa 283** continuou desmarcado — e
  o plano da 340 o leu como aberto. **O registro estava errado**; corrigido no fechamento (o item passa a `[x]` com os hashes da 285).
- **A v1 hoje.** `POST /api/almoxarifado/movimentacoes` (`server/routes/almoxarifado.js`) monta os params do motor à mão
  (`material_id, tipo, quantidade, motivo, referencia, observacoes, justificativa: motivo || null`) — `motivo_id` do body **não chega** ao
  motor (provado em `motivosMovimentacaoUso` (8), RN-07 da Etapa 66) — e exige `motivo` texto para SAIDA e AJUSTE (*"Motivo é obrigatório
  para saída e ajuste"*).
- **A tela hoje.** O modal rápido de `MateriaisAlmoxarifado.js` (botões de entrada/saída da linha) tem um `<input>` de texto "Motivo" e
  manda `{ material_id, tipo, quantidade, motivo, referencia }`.
- **Os tipos casam.** Os quatro tipos da v1 (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO) estão em `TIPOS_MOVIMENTO_ROTA` com o mesmo nome
  (medido com `node -e`): o cadastro aceita cada um, e o `GET /motivos-movimentacao?tipo=` responde para os quatro. A D8 da 66 (`AJUSTE` não
  casa com `AJUSTE_POSITIVO`) não morde: a v1 grava `AJUSTE` mesmo.
- **O motor já valida tudo** (`motivoMovimentacao.resolverMotivoDoCadastro`, chamado no topo de `registrarMovimentacao`): formato, "os
  dois", inexistente, desativado, não serve ao tipo; grava o nome do momento + o id e a justificativa *"Nome — complemento"*.
- **O molde da tela** é a Nova Movimentação (`MovimentacoesAlmoxarifado.js`, Etapa 66 RN-09): select com os motivos do tipo + *"Outro
  (digitar)"*, complemento opcional, busca que falha cai no texto com aviso.

## Decisões

- **B1718 — a v1 passa o `motivo_id` ao motor, com a mesma régua da v2.** Com `motivo_id` (qualquer valor que não seja ausente/`null`), a
  exigência *"Motivo é obrigatório para saída e ajuste"* é satisfeita pelo cadastro e quem julga é o motor (as cinco literais da Etapa 66);
  o complemento vai em `justificativa`. Por consequência, `motivo` texto **e** `motivo_id` juntos passam a ser **400** *"Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"* — antes a v1 aceitava e jogava o `motivo_id` fora (o teste (8) da 66
  provava isso; revogado aqui e dito no próprio teste). **Descartado:** ignorar o `motivo_id` quando vier texto (mantinha o (8), mas deixava
  duas regras para o mesmo campo — a v1 calaria o que a v2 recusa). Reversível: na rota, mandar `motivo_id: null` quando houver texto.
  Sem `motivo_id`, o corpo de antes passa **idêntico** (inclusive `justificativa` do body ignorada, como sempre).
- **B1719 — a resposta 201 da v1 diz o motivo gravado.** Com `motivo_id`, `motivo` da resposta é o **nome do cadastro** gravado no livro
  (antes da 341 a v1 só ecoava o body) e ganha `motivo_id`. Sem `motivo_id`, a resposta é a de antes, **com as mesmas chaves**. Aditivo.
  *(Revisto na T4: esta linha dizia "a de antes, mais `motivo_id: null`" — **estava errado**: o RN-202.07/08 de `movimentacaoV1Lote` congela as 9
  chaves da resposta; `69eb8943`.)*

## Regras (RN-341.xx)

- **RN-341.01** — v1 com `motivo_id` válido (serve ao tipo, ativo) e sem `motivo`: 201; o livro grava `motivo_id`, `motivo` = nome do
  cadastro e `justificativa` = nome (sem complemento) ou *"Nome — complemento"*; vale para SAIDA e AJUSTE sem texto (a exigência é
  satisfeita) e para ENTRADA.
- **RN-341.02** — v1 com `motivo_id` recusado pelo motor responde 400 com a literal da Etapa 66 (formato, os dois, não encontrado,
  desativado, não serve ao tipo) e **nada** muda (livro e saldo intactos).
- **RN-341.03** — v1 sem `motivo_id`: idêntica a antes (texto livre; SAIDA/AJUSTE sem texto → *"Motivo é obrigatório para saída e
  ajuste"*); `motivo_id: null` conta como ausente.
- **RN-341.04** — a movimentação rápida com motivo do cadastro entra no relatório *Movimentações por motivo* (Etapa 340) — integração
  pela rota.
- **RN-341.05 (tela)** — o modal rápido busca `GET /almoxarifado/motivos-movimentacao?tipo=<tipo>` ao abrir e ao trocar o tipo. Com lista:
  select *"Selecionar motivo..."*, os motivos, *"Outro (digitar)"*; motivo do cadastro → payload com `motivo_id` numérico, **sem** `motivo`,
  e o complemento (se houver) em `justificativa`; *"Outro"* → o campo de texto e o payload de antes.
- **RN-341.06 (tela)** — sem motivo cadastrado para o tipo, só o campo de texto de antes; a busca que falha também, com o aviso
  *"Não foi possível carregar os motivos do cadastro — digite o motivo."* A busca nunca trava a movimentação.
- **RN-341.07 (tela)** — trocar o tipo limpa a escolha do cadastro que não vier na lista do tipo novo; o texto digitado antes de a lista
  chegar vira *"Outro"* (não some atrás do select).

## Contrato (congelado)

`POST /api/almoxarifado/movimentacoes` (v1), gate `movimentar` (sem mudança)

- Body: o de antes + `motivo_id` (inteiro positivo, opcional) + `justificativa` (texto, opcional; **só lido com `motivo_id`**).
- **201** `{ id, material_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo[, motivo_id], referencia, observacoes[, aviso_validade] }`
  — `motivo` e `motivo_id` = os gravados no livro, **só** quando houver `motivo_id` (B1719); sem ele, as chaves de antes.
- **400** as literais de antes, mais as da Etapa 66 vindas do motor: `motivo_id deve ser um número inteiro positivo`; `Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois`; `Motivo de movimentação não encontrado`; `O motivo "<nome>" está
  desativado`; `O motivo "<nome>" não serve para movimentação do tipo <TIPO>`.
- A tela consome `GET /api/almoxarifado/motivos-movimentacao?tipo=<TIPO>` (sem mudança).

## Tasks (todas `tronco`, sequenciais — uma pessoa, sem paralelismo)

- [x] **T1** — teste `server/tests/api/motivoNaMovimentacaoRapida.api.test.js` (vermelho), com a integração pela rota (v1 → relatório
  *Movimentações por motivo*); o (8) de `motivosMovimentacaoUso` passa a provar o 400 "os dois" (B1718). — `d1db8209`.
- [x] **T2** — a rota v1. Controle positivo por sabotagem (perl, cópia, md5). — `d1db8209`, `69eb8943`.
- [x] **T3** — teste de tela `client/src/components/almoxarifado/MateriaisMovRapidaMotivo.test.js` (vermelho) e o modal. Controle positivo. — `a27173da`.
- [x] **T4** — suítes (`test:api`, `test:almoxarifado`, Jest, build), uma por vez — ver "Verificação".
- [x] **T5** — fechamento: novidades (B1718, B1719, D (341), F (341), topo e "Onde estamos"), spec 01 (o item dos motivos) e 05 (o C566, que
  **estava errado**), mapa (linha 01), guia (topo e seção com roteiro), manual (6.4b), este plano.

## Execução (12/12/2026)

- **T1** — 5 cenários; vermelho medido antes do código: **0/5** (a resposta sem `motivo_id`, *"Motivo é obrigatório para saída e ajuste"* com o
  motivo da lista). O (8) da Etapa 66 (*"motivo_id no body NAO chega ao motor"*) foi **revisto**, dito no próprio teste: agora prova o 400 "os dois"
  com livro e saldo intactos (**11/0**).
- **T4 (divergência)** — a 1ª `test:api` deu **750/753**: além dos 2 de Propostas, `movimentacaoV1Lote` (RN-202.07/08, 3 cenários) — o
  `motivo_id: null` acrescentado em toda resposta quebrava as 9 chaves congeladas. Corrigido em `69eb8943` (a chave só com o cadastro), com
  controle positivo (a chave sempre presente derruba o RN-341.03 e os 3 do RN-202).
- **T2** — `comCadastro` na rota: a exigência de motivo aceita o cadastro, o motor recebe `motivo_id` e o complemento em `justificativa`; sem
  `motivo_id` o corpo de antes. A resposta relê o livro (`motivo`, `motivo_id`). **5/5.** Controle positivo (perl com âncora contada = 1, cópia no
  scratchpad, md5 antes/depois, restaurado ao md5 pós-código a cada uma): cinco sabotagens, todas vermelhas pela asserção certa — `comCadastro`
  sempre falso (4 caem: *"Motivo é obrigatório"*); `motivo_id` não repassado (4: livro sem id); complemento descartado (o cenário do complemento);
  resposta ecoando o body (o cenário da B1719); a exigência ignorando o cadastro (4).
- **T3** — 8 cenários de tela; vermelho antes do código: **0/8**. O modal ganhou o estado único `movMot` (`escolha`, `texto`, `compl`) — a lista
  que chega mexe nos três juntos (a 1ª versão encadeava `setState` dentro de outro, trocada antes de rodar). **8/8.** Controle positivo: seis
  sabotagens — payload ignorando o cadastro (3 caem), o texto junto (2), a escolha que não serve não limpa, o texto cedo não vira "Outro" (1), a falha
  sem aviso (1), sem a busca (8). **Divergência:** a sabotagem "a escolha que não serve não limpa" **passou verde** na 1ª rodada — o select do tipo
  novo já mostrava vazio (nenhuma opção com aquele id) e o payload procura o id na lista atual, então nada errado saía; só a **volta** ao tipo
  anterior ressuscitava a escolha. O cenário RN-341.07 ganhou a volta e a sabotagem passou a cair (1).

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: o contrato da v1 contra o motor (`resolverMotivoDoCadastro`: `null` = ausente; tipo inválido passa e cai
na recusa de tipo da própria v1, antes), o traçado do último gesto (cadastrar → janela rápida → livro/extrato → *Movimentações por motivo*, o
RN-341.04 pela rota) e os outros chamadores da v1 com `motivo_id` (só os testes; a tela não mandava).

## Verificação

- `cd server && npm run test:api` (12/12/2026): 1ª rodada **750/753** (os 2 de Propostas + `movimentacaoV1Lote`, a chave da resposta — T4
  acima); depois de `69eb8943`, **751/753**: os 2 que falham são os de Propostas que já falhavam antes (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas) — não tocados por esta etapa.
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `motivoNaMovimentacaoRapida.api.test.js` **5/5**; `motivosMovimentacaoUso.api.test.js` **11/0**; `movimentacaoV1Lote.api.test.js` **37/0**.
- Jest da tela, **suíte inteira: não concluída** — a rodada completa (`--maxWorkers=2`) foi **interrompida pelo sistema por falta de memória** e
  não foi repetida. Rodado no lugar dela o lote dos arquivos que tocam a tela de Materiais e os motivos (`Materiais*`, `Etapa160`, `Etapa161`,
  `anexosEntidades`, `MovimentacoesMotivoCadastro`; `--maxWorkers=1`, 13 suítes): 3 rodadas — **182/182** numa, **180/182** em duas. As 2
  que falham às vezes são *"MateriaisAlmoxarifado — RN-01: a ação Plano de inspeção"* (o botão em toda linha; clicar noutra linha): passam com o
  arquivo sozinho (29/29) e **falham também com a tela de antes desta etapa** (o lote rodado com o componente do HEAD anterior, cópia + md5: 1 de 2
  rodadas com as mesmas 2) — instabilidade de tempo que já existia (a lista espera 350 ms), não desta etapa.
- `cd client && CI=true npx react-scripts build`: **compilou** (CI=true, sem aviso).
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (nada de validação, ALTER ou SQLite mudou; o pedido desta etapa lista só as
  suítes acima).

## Retro (4 números)

- Rodadas de correção até verde: 1 no código (a chave da resposta, `69eb8943`); 1 no **teste** (o RN-341.07 sem a volta ao tipo anterior — acima).
- Achados de revisão: 2 reais (a sabotagem que passou; a chave da resposta, pega pela suíte completa e não pela minha revisão), 0 ruído.
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 340: nenhum achado nesta etapa.

## Próxima tarefa detalhada

O mapa do almoxarifado continua sem pendência grande que não dependa de resposta. Candidatas, em ordem de valor (medir antes de prometer):

1. **Feature 01 — tornar obrigatório escolher o motivo da lista, por tipo, configurável** (checklist dos motivos: *"tornar obrigatório escolher do
   cadastro (por tipo, configurável) — depende de o cadastro estar em uso"*; com a 341 as duas telas que movimentam à mão já oferecem a lista).
   Desligado por padrão (nada muda até o administrador marcar). Contrato a consumir: `GET/PUT /api/almoxarifado/configuracoes` (as chaves de
   `configuracoes_almoxarifado`) e `GET /api/almoxarifado/motivos-movimentacao/tipos` (os tipos que aceitam motivo). **Ponto de atenção:** a
   exigência vale **só nas portas manuais** (v1 `POST /movimentacoes`, v2 `POST /movimentacoes/v2`, `/transferencias`), **nunca** no motor —
   requisição, recebimento, inventário e estorno chamam `registrarMovimentacao` direto e não podem passar a ser recusados. A tela esconde o
   *"Outro (digitar)"* do tipo obrigatório; o servidor recusa com literal nova. Tela + rota, ~1h15.
2. **Feature 05 — D (285) 1 / D (283) 1** (a janela de entrega com o item no automático acima da parte separada; o teto que conta uma baixa só) —
   motor, ~1h30, **só se aparecer na operação** (o texto da spec diz isso).
3. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 (BOM/OP) — não escolher.

Nada desta etapa precisa ser reaberto: a v1 sem `motivo_id` é idêntica a antes e a tela cai no texto quando a lista falha.
