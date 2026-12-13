# Almoxarifado — Etapa 347: o motivo da lista na devolução (feature 01, D (341) 1, 4ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 346, item 1. Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-13_motivo-da-lista-na-devolucao.md` (`1fb038d6`, 1h15). Letra B: **B1739** a **B1743**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 13/12/2026)

- **Rota:** `POST /api/almoxarifado/devolucoes` (`auth`, `requirePermission('movimentar')`, **sem** `validate`, `extended.js` ~1612) →
  `returnService.registrarDevolucao(db, user, req.body)`. Único chamador do serviço. A devolução de material de cliente
  (`/materiais-cliente/devolucoes`) é outra porta, que não passa por ele.
- **O código fixo:** `motivo` é obrigatório (*"material_id, quantidade e motivo são obrigatórios"*), mas o serviço **não** confere o código
  contra `MOTIVOS` (`returnService.js:21`, só exportado) — qualquer texto passa. Gravado em `devolucoes_material_almoxarifado.motivo` e
  repassado como `motivo` às pernas ENTRADA_DEVOLUCAO (ESTOQUE, QUARENTENA, SUCATA), SUCATA e RETRABALHO. A perna BLOQUEIO da quarentena
  tem `motivo` fixo *"Devolução para quarentena"*. Justificativa das pernas hoje: `observacoes` (ENTRADA_DEVOLUCAO), `observacoes || motivo`
  (SUCATA), nenhuma (RETRABALHO).
- **`motivo_id` no body hoje:** ignorado (a desestruturação não o lê) — a devolução respondia 201 e o id sumia.
- **Trava:** as pernas de ESTOQUE, QUARENTENA e SUCATA rodam em `trava.naTravaDoMaterial(material_id, pernas)` (Etapas 97 e 121); a
  validação e o `INSERT … WHERE EXISTS` ficam **fora**. O motivo tem de ser julgado **antes** do `INSERT` (uma recusa depois dele cairia na
  compensação e apagaria a linha — funcionaria, mas é escrita desnecessária).
- **Motor:** a opção `motivoIdDoCadastro` (345, `stockService.js` ~1494) grava o id sem reescrever o `motivo` e não olha o tipo da perna.
- **Cadastro:** `TIPOS_DE_MOTIVO` = 15 da rota + `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO` (18). **Os 15 da rota já incluem `DEVOLUCAO`** (o tipo
  simples da v2, `schema.js:172`; no livro, legado de banco antigo — `movementTypes.TIPOS_DEVOLUCAO`) e `ENTRADA_DEVOLUCAO`. *Medido só na T1, ao
  ver o RN-347.02 do primeiro desenho falhar: a 1ª versão deste plano mandava acrescentar `DEVOLUCAO` ao cadastro, o que o repetiria no `/tipos`.*
- **Relatórios:** *Movimentações por motivo* conta toda linha com `motivo_id` (menos ESTORNO) — conta as pernas sozinho. *Perdas por
  motivo* só lê PERDA e PERDA_TERCEIRO; *Ajustes por motivo* só ajustes — nenhum dos dois muda.
- **Tela:** `DevolucoesAlmoxarifado.js` — `MOTIVOS` próprio (o mesmo código com rótulo), select `#dev-motivo` obrigatório, toast *"Informe o
  motivo da devolução"*, `#dev-observacoes`. A lista de devoluções mostra o rótulo do código.
- **Tamanho:** serviço + um campo na tela (molde pronto); a 1ª versão contava "uma entrada no cadastro", que não foi preciso (B1739). ~1h15 — cabe no limite. **Fica de fora** a coluna do
  motivo da lista na **lista de devoluções** (precisaria de coluna nova em `devolucoes_material_almoxarifado`; ver B1742).

## Decisões

- **B1739 — o motivo é julgado contra `DEVOLUCAO`, que o cadastro já tinha** (um dos 15 da rota): `TIPOS_DE_MOTIVO` e `/tipos` **não mudam**
  (18), a aba não muda. A *"Escolha da lista obrigatória"* já aceita DEVOLUCAO (vale para a movimentação manual); como a lista é opcional na tela
  de Devoluções (B1740), marcá-la **não** a pega. **Descartado:** um tipo novo (repetiria DEVOLUCAO — a 1ª versão deste plano, errada);
  ENTRADA_DEVOLUCAO (a devolução para RETRABALHO não tem entrada); o tipo de cada perna. *A 1ª versão desta decisão dizia "DEVOLUCAO entra como
  tipo de motivo, `/tipos` com 19, fora da obrigatória, a aba tira dos checkboxes" — **estava errada**, pelo motivo acima.*
- **B1740 — o código fixo continua obrigatório e igual; o motivo da lista é um complemento OPCIONAL (`motivo_id`).** Caminho reversível
  sugerido pela 346: a sugestão de condição e destino da tela, a lista de devoluções e o `motivo` do livro continuam pelo código. **Descartado:**
  trocar a lista fixa pelo cadastro (o código viraria texto do cadastro, a sugestão da tela perderia a chave e as devoluções antigas ficariam
  com dois formatos) — irreversível sem migração de dados.
- **B1741 — o motivo é julgado no serviço, antes do `INSERT` da devolução e fora da trava** (`resolverMotivoDaDevolucao(db, body)` →
  `validarMotivoDoTipo(db, { motivo_id }, 'DEVOLUCAO')`, as literais da Etapa 66). O `motivo` (o código) **não** conta como "os dois": ele é
  obrigatório aqui. O complemento é `observacoes` (texto); a justificativa das pernas que levam o motivo da devolução (ENTRADA_DEVOLUCAO, SUCATA,
  RETRABALHO) vira *"Nome"* ou *"Nome — observações"*, e o id vai pelo 4º argumento (`motivoIdDoCadastro`). A perna BLOQUEIO da quarentena
  (motivo fixo, justificativa fixa) **não** leva o id: ela é a retenção para inspeção, não o motivo da devolução. `observacoes` da linha da
  devolução continua como foi digitada. Sem `motivo_id`, tudo como antes. **Descartado:** julgar dentro das pernas (sob a trava, e uma recusa
  ali passaria pela compensação); mandar `motivo_id` nos params (o motor reescreveria o `motivo` com o nome).
- **B1742 — sem coluna nova:** o id fica só no livro (as pernas). A lista de devoluções continua mostrando o código. **Descartado nesta fatia:**
  `devolucoes_material_almoxarifado.motivo_id` + a coluna na lista — é a próxima fatia, se a operação pedir.
- **B1743 — na tela, o campo novo *"Motivo da lista (opcional)"* aparece só quando há motivos ativos de DEVOLUCAO** (busca
  `?tipo=DEVOLUCAO` ao abrir o formulário; lista vazia ou busca que falha → o formulário de antes). Opcional, sem *"Outro (digitar)"*: o
  código fixo já é o motivo obrigatório e as Observações já são o texto livre. Envio `motivo_id` só quando escolhido. **Descartado:** a
  escolha obrigatória com *"Outro"* das três fatias anteriores (lá o motivo da lista substitui a justificativa; aqui ele complementa o código).

## Regras (RN-347.xx)

- **RN-347.01** — O cadastro **já** aceita DEVOLUCAO (POST, PUT); `?tipo=DEVOLUCAO` lista os ativos dele; `GET /tipos` continua = os 15 da rota
  + `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO` (18, sem repetição).
- **RN-347.02** — Com a obrigatória marcada em DEVOLUCAO, a devolução sem `motivo_id` continua 201; a movimentação manual (v2) do tipo DEVOLUCAO
  com motivo digitado continua recusada.
- **RN-347.03** — Devolução para ESTOQUE com `motivo_id` de motivo ativo de DEVOLUCAO → 201; a ENTRADA_DEVOLUCAO grava `motivo_id`, `motivo` =
  o código e `justificativa` = *"Nome — observações"* (ou *"Nome"* sem observações); a linha da devolução guarda o código e as observações
  como digitadas; o saldo sobe.
- **RN-347.04** — QUARENTENA: a ENTRADA_DEVOLUCAO leva o id, o BLOQUEIO não (`motivo_id` nulo, *"Devolução para quarentena"*). SUCATA: a
  ENTRADA_DEVOLUCAO e a SUCATA levam o id. RETRABALHO: a perna leva o id e a justificativa.
- **RN-347.05** — Recusas (400, nada gravado — nem linha da devolução, nem livro, nem saldo): formato, inexistente, desativado, *"não serve
  para movimentação do tipo DEVOLUCAO"* (literais da Etapa 66). Os obrigatórios (`material_id`, `quantidade`, `motivo`) continuam primeiro.
- **RN-347.06** — Sem `motivo_id`, como antes (`motivo_id` nulo, justificativa = observações).
- **RN-347.07** — O Histórico filtrado pelo motivo traz as pernas; *Movimentações por motivo* conta-as (ENTRADA_DEVOLUCAO, SUCATA).
- **RN-347.08** — Tela *Nova devolução*: com motivos ativos de DEVOLUCAO, select `#dev-motivo-lista` *"Motivo da lista (opcional)"*
  (*"Nenhum"* + motivos); escolhido → o envio leva `motivo_id`; sem escolher → o envio de antes. Lista vazia ou busca que falha → sem o
  campo. O código fixo continua obrigatório (*"Informe o motivo da devolução"*).

## Contrato (congelado)

`POST /api/almoxarifado/devolucoes` — `movimentar`.

- Corpo: o de hoje + `motivo_id?` (inteiro positivo, motivo ativo de DEVOLUCAO).
- **201** como hoje. **400** com as literais da RN-347.05.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → sem mudança (`[...15 da rota, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO']`).

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: `motivoDaDevolucao.api.test.js` (vermelho), `resolverMotivoDaDevolucao`, serviço. Controle positivo. — `084060c0`.
- [x] **T2** — tela: `DevolucoesMotivoDaLista.test.js` (vermelho), o campo. Controle positivo. — `834c8947`. (O filtro da aba saiu: DEVOLUCAO
  continua podendo ser marcada na obrigatória — B1739.)
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1739 a B1743, D (347), F (347), topo, "Onde estamos"; D (341) 1 e D (346) 1 com a devolução), spec 01 (a
  afirmação do plano da 346 sobre "um tipo novo" corrigida), mapa, guia, manual (6.4b, 12.1 e *Movimentações por motivo*), este plano.

## Execução (13/12/2026)

- **T1** — 1ª versão do teste com 11 cenários; vermelho antes do código: **2/11** passavam (o RN-347.02 da 1ª versão e o RN-347.06, a devolução
  sem motivo da lista) e **9/11 vermelhos**. Com o código, o RN-347.02 da 1ª versão **passou a falhar**: o `PUT /obrigatorios` aceitou DEVOLUCAO —
  porque DEVOLUCAO já era um dos 15 da rota. O acréscimo a `TIPOS_DE_MOTIVO` foi desfeito e os dois cenários de cadastro reescritos (o `/tipos`
  continua com 18 sem repetir; a obrigatória em DEVOLUCAO não pega a tela de Devoluções e continua pegando a v2). `resolverMotivoDaDevolucao(db,
  body)` em `motivoMovimentacao.js` julga só `{ motivo_id }` com `validarMotivoDoTipo(..., 'DEVOLUCAO')` (o código em `motivo` não conta como "os
  dois") e monta *"Nome"* / *"Nome — observações"*; `registrarDevolucao` o chama logo depois dos obrigatórios, antes de qualquer escrita; as pernas
  ENTRADA_DEVOLUCAO (dois lugares), SUCATA e RETRABALHO recebem `{ motivoIdDoCadastro }` no 4º argumento e a justificativa nova; o BLOQUEIO da
  quarentena, não. **11/11**. Nenhum congelado mudou (o cadastro não mudou). Vizinhos (um por vez, todos com saída 0): 16 `devolucao*`, 8
  `motivo*`, 21 `estorno*`, `lotes`, `loteRotas`, `relatorioMovimentacoesPorMotivo`. Controle positivo (âncora contada = 1, cópia no scratchpad,
  md5 antes/depois iguais): **7 sabotagens, todas vermelhas no cenário certo** — o serviço sem julgar (7 cenários); o id fora das pernas (6); julgar
  contra BLOQUEIO (7); o id também no BLOQUEIO da quarentena (347.04 quarentena, 347.07); a justificativa de antes (4); o id nos params (5, pela
  recusa *"…não os dois"* do motor); julgar **depois** do `INSERT` (347.05, *"uma recusa gravou a devolucao"*). Duas tentativas de sabotagem saíram
  sem efeito (âncora 0 e perl sem casar) e foram refeitas — contadas só as que mudaram o arquivo.
- **T2** — 7 cenários; vermelho (a tela de antes no lugar): **4/7 vermelhos**, 3 verdes (sem escolher, lista vazia, busca que falha — o
  comportamento de antes). `abrirModal` busca `?tipo=DEVOLUCAO`; `FORM_VAZIO.motivo_id`; campo `#dev-motivo-lista` só com lista não vazia; o envio
  leva `motivo_id: Number(...)` só quando escolhido. **7/7**. Vizinhos `Devolucoes*`, `MotivosObrigatorios*`, `Configuracoes*`: 7 suítes, 102/102.
  Controle positivo: **5 sabotagens, todas vermelhas no cenário certo** — busca de outro tipo (1); sem `motivo_id` no envio (1); campo sempre
  visível (2); id como texto (1); a lista dispensando o código (1).
- **Divergência do plano:** a B1739 (acima) — o tipo já existia; o filtro da aba previsto na T2 não foi feito.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar
sem subagentes; as revisões foram minhas: (1) **a trava** — o motivo é julgado em `registrarDevolucao` antes do `INSERT … WHERE EXISTS` e da
`naTravaDoMaterial` das pernas; dentro da seção só entra como valor (a opção do motor) — a releitura de `reconferirNaTrava` e a régua
`devolucaoViva` não mudaram; (2) **o body** — o serviço monta os params das pernas à mão: o `motivo_id` do body nunca chega ao motor pelos params
(lá ele reescreveria o `motivo`); a opção vem só do 4º argumento; (3) **a compensação** — nenhuma escrita nova: a recusa sai antes do `INSERT`, e o
desfazer da devolução (contagem por `referencia`) não muda; (4) **a recusa do estorno da SUCATA** casa por `referencia`, não por `motivo` — não
colide; (5) **o relatório** — *Movimentações por motivo* conta qualquer linha com `motivo_id` menos ESTORNO: entra a devolução; *Perdas por motivo*
(PERDA, PERDA_TERCEIRO) e *Ajustes por motivo* não; (6) **ordem das recusas** — obrigatórios → motivo da lista → material (*"Material não
encontrado"*) e o resto de antes; (7) **corrida aceita** — o motivo desativado entre a validação e o `INSERT` grava, a mesma janela das fatias
anteriores e do motor desde a Etapa 66.

## Verificação (13/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **756/758** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). Um arquivo a mais que na 346 (`motivoDaDevolucao`).
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **310 suítes, 3915/3915** (a suíte inteira terminou; nenhuma
  morta por memória).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (o pedido desta etapa lista só as suítes acima; nenhuma migração nem
  coluna nova — `motivo_id` já existia no livro desde a Etapa 66).

## Retro (4 números)

- Rodadas de correção até verde: 1 (o RN-347.02 da 1ª versão, ao falhar com o código, mostrou que DEVOLUCAO já era tipo do cadastro).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima). Achado da medição: o tipo já existia (a "Próxima tarefa" da 346 e a 1ª
  versão deste plano estavam erradas).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 346: nenhum achado nesta etapa (`motivoDoDesbloqueio` 10/10 segue verde).

## Próxima tarefa detalhada

A devolução saiu da D (341) 1 (como complemento). O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (347) 1: o motivo da lista na lista de devoluções** (**Almoxarifado → Devoluções**, a tabela). Só se a operação pedir —
   medir antes. Hoje o id fica só nas pernas do livro (`referencia = DEV-<id>`). Dois caminhos: (a) coluna `motivo_id` em
   `devolucoes_material_almoxarifado` (ALTER no callback do CREATE em `services/almoxarifado/schema.js`; gravada no `INSERT` da devolução — os dois
   ramos, o condicional `… WHERE EXISTS` e o `VALUES`; `listarDevolucoes` com `LEFT JOIN motivos_movimentacao_almoxarifado`), ou (b) sem coluna, um
   subselect em `listarDevolucoes` pela perna (`SELECT motivo_id FROM movimentacoes_almoxarifado WHERE referencia = 'DEV-' || d.id AND motivo_id IS NOT
   NULL LIMIT 1`). (b) não precisa de migração (a perna estornada continua no livro com o id). Ponto de atenção:
   devolução antiga não tem o id — mostrar vazio; e a devolução para Quarentena tem duas pernas (só a entrada leva o id).
2. **Feature 01 — as outras fatias da D (341) 1** (inventário — os ajustes nascem no fechamento da contagem, sem janela de motivo por item; não
   conformidade — a liberação grava `MOTIVO_LIBERACAO_NC`, que a recusa do estorno compara): cada uma tem tela e regra próprias.
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.

O que já está pronto e a próxima não precisa reabrir: `resolverMotivoDaDevolucao(db, body)` (null sem `motivo_id`; o id e a justificativa);
`registrarDevolucao` já passa o id às pernas; o campo da tela (`#dev-motivo-lista`, `motivosDaLista`); o molde dos testes
(`motivoDaDevolucao.api.test.js`, `DevolucoesMotivoDaLista.test.js`).
