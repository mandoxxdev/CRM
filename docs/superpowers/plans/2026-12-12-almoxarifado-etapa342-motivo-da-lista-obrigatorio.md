# Almoxarifado — Etapa 342: motivo da lista obrigatório por tipo, configurável (feature 01, 1ª parte)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 341, candidata 1. Feature 01 (🟡), checklist dos motivos da Etapa 66
> (`specs/modulo-almoxarifado/01-cadastros-materiais/README.md`: *"tornar obrigatório escolher do cadastro (por tipo, configurável) —
> depende de o cadastro estar em uso"*). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-da-lista-obrigatorio.md`
> (`7fa3dd67`, 1h30). Letra B: **B1720** a **B1723** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **A configuração.** `configuracoes_almoxarifado` é chave/valor texto, semeada em `services/almoxarifado/schema.js` (o `PUT
  /configuracoes` só grava chave semeada). O gate do `GET/PUT /configuracoes` é o admin do almoxarifado (`denyUnlessAlmoxAdmin`) e o GET
  não é legível pelo almoxarife; o cadastro de motivos grava com `requirePermission('configurar')` (só ADMINISTRADOR) e lê com `auth`.
- **A aba.** `TabMotivosMovimentacao` (`ConfiguracoesAlmoxarifado.js`) já carrega os 15 tipos de `GET /motivos-movimentacao/tipos`
  (`TIPOS_MOVIMENTO_ROTA`) e desenha os checkboxes do formulário; a aba **Geral** manda só a lista fixa `CAMPOS` no PUT (chave nova não vai
  junto).
- **As portas manuais.** v1 `POST /movimentacoes` (`routes/almoxarifado.js`), v2 `POST /movimentacoes/v2` e `POST /transferencias`
  (`routes/almoxarifado/extended.js`). As três chamam `stockService.registrarMovimentacao`; requisição, recebimento, inventário, estorno,
  devolução etc. chamam o motor direto ou por rota própria — **o motor não muda**.
- **Rota com `:id`.** `PUT /motivos-movimentacao/:id` existe; a rota nova `/motivos-movimentacao/obrigatorios` tem de ser registrada
  **antes** dela (senão o Express casa `obrigatorios` como `:id`).
- **Tamanho.** A tarefa inteira (regra + configuração + aba + esconder o *"Outro (digitar)"* nas duas telas que movimentam) passa de 1h30.
  Esta etapa é a **1ª parte**: regra nas três portas + configuração + aba. Esconder o *"Outro"* fica para a próxima (ver o fim).

## Decisões

- **B1720 — a configuração mora numa chave só, gravada por rota própria do cadastro de motivos.** Chave
  `motivo_cadastro_obrigatorio_tipos` (texto JSON, lista de tipos; nasce `'[]'` = desligado), lida e gravada por
  `GET/PUT /api/almoxarifado/motivos-movimentacao/obrigatorios` — GET para qualquer usuário do módulo (a próxima etapa precisa dela nas
  telas de movimentação, que o almoxarife abre), PUT com `configurar` (o mesmo gate do cadastro de motivos), auditoria `configuracao`.
  O `PUT /configuracoes` genérico **recusa** a chave apontando a aba (molde das chaves secretas). **Descartado:** gravar pelo `PUT
  /configuracoes` (a próxima tarefa dizia "consumir GET/PUT /configuracoes") — o GET dele é só do admin do almoxarifado, e o almoxarife
  não conseguiria ler a regra; e duas portas para a mesma chave dariam duas validações. Reversível: a chave é a mesma; tirar a recusa
  do PUT genérico devolve a porta.
- **B1721 — "obrigatório" = o corpo tem de trazer `motivo_id`.** Nas três portas manuais, com o tipo marcado, sem `motivo_id` (ausente ou
  `null`) → 400 com literal nova, antes do motor. Com `motivo_id`, quem julga é o motor (formato, os dois, inexistente, desativado, não
  serve ao tipo — as literais da Etapa 66). A conferência fica **na rota**, nunca no motor: requisição, recebimento, inventário, estorno e
  as demais portas que chamam `registrarMovimentacao` não passam a ser recusadas.
- **B1722 — tipo marcado sem nenhum motivo ativo para ele continua obrigatório, com outra literal.** A movimentação manual daquele tipo
  fica impossível até alguém cadastrar (ou reativar) um motivo — a mensagem diz isso e onde cadastrar. **Descartado:** soltar a exigência
  quando a lista do tipo está vazia (calaria a regra que o administrador ligou, sem ninguém ver). Reversível: uma condição na conferência.
- **B1723 — a gravação não exige motivo ativo para o tipo marcado.** O PUT aceita marcar um tipo sem motivo (o administrador pode marcar e
  cadastrar depois); a tela avisa ao lado do tipo *"sem motivo ativo"*. Reversível.

## Regras (RN-342.xx)

- **RN-342.01** — desligado por padrão: a chave nasce `'[]'`; v1, v2 e `/transferencias` sem `motivo_id` respondem como antes.
- **RN-342.02** — tipo marcado: v1, v2 e `/transferencias` sem `motivo_id` (ausente ou `null`) → **400** *"Movimentação do tipo ⟨TIPO⟩ exige
  escolher o motivo da lista de motivos cadastrados"*; nada muda (livro e saldo intactos). Vale mesmo com `motivo` texto preenchido e,
  na v1, antes da exigência antiga de motivo da SAIDA/AJUSTE.
- **RN-342.03** — tipo marcado sem nenhum motivo ativo que sirva a ele → **400** *"Movimentação do tipo ⟨TIPO⟩ exige escolher o motivo da lista,
  mas não há motivo ativo para este tipo — cadastre um em Configurações → Motivos de Movimentação"*.
- **RN-342.04** — tipo marcado com `motivo_id` válido → 201 como na Etapa 66/341; tipo **não** marcado → texto livre continua valendo.
- **RN-342.05** — o motor não confere: requisição/recebimento/inventário/estorno seguem sem `motivo_id`. Provado pelo serviço
  (`registrarMovimentacao` direto com SAIDA e texto → grava) e pela rota (o estorno, `POST /movimentacoes/:id/cancelar`, de uma ENTRADA e
  de uma SAIDA feitas com o motivo da lista, com ENTRADA e SAIDA marcados → 200; ESTORNO nem é tipo marcável).
- **RN-342.06** — `GET /motivos-movimentacao/obrigatorios` → `{ tipos: [...] }` para qualquer usuário do módulo; `PUT` com `configurar`:
  `{ tipos: [...] }`, lista (vazia desliga), cada tipo de `TIPOS_MOVIMENTO_ROTA`, repetidos saem, ordem do servidor; audita a mudança
  (`configuracao`, `EDICAO`, só se mudou). Recusas literais abaixo.
- **RN-342.07** — `PUT /configuracoes` com a chave → **400** *"Configuração "motivo_cadastro_obrigatorio_tipos" só pode ser alterada em
  Configurações → Motivos de Movimentação"*.
- **RN-342.08 (tela)** — a aba Motivos de Movimentação ganha o bloco *"Escolha da lista obrigatória"*: um checkbox por tipo (de
  `/tipos`), marcados pelo GET; *"sem motivo ativo"* ao lado do tipo marcado que não tem motivo ativo; botão *"Salvar obrigatórios"* só com
  `configurar` (sem ele os checkboxes ficam desabilitados); o PUT manda os tipos na ordem do servidor; sucesso → toast *"Escolha da lista
  obrigatória salva"*; erro → a mensagem do servidor.

## Contrato (congelado)

- `GET /api/almoxarifado/motivos-movimentacao/obrigatorios` (auth do módulo) → **200** `{ tipos: string[] }`. Valor corrompido no banco →
  `{ tipos: [] }` (e log) — a regra falha **aberta** (o motor e as portas seguem como antes), como a leitura de configuração no resto do
  módulo.
- `PUT /api/almoxarifado/motivos-movimentacao/obrigatorios` (`configurar`) body `{ tipos }` → **200** `{ tipos }`;
  **400** *"tipos deve ser uma lista de tipos de movimentação"* (não lista); **400** *"Tipo de movimentação inválido para motivo: ⟨X⟩"*
  (a literal do cadastro); **403** do `requirePermission`.
- v1/v2/`/transferencias`: **400** as duas literais das RN-342.02/03, além das de antes.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — teste `server/tests/api/motivoDaListaObrigatorio.api.test.js` (vermelho): RN-342.01 a .07, com a integração pela rota
  (configurar pela rota nova → movimentar pelas três portas → estorno pela rota) e pelo serviço. — `70e5cd0b`.
- [x] **T2** — serviço (`motivoMovimentacao.js`: ler/gravar/conferir), seed da chave, rotas, recusa no PUT genérico. Controle positivo. — `70e5cd0b`.
- [x] **T3** — teste de tela `client/src/components/almoxarifado/MotivosObrigatoriosConfig.test.js` (vermelho) e o bloco na aba. Controle
  positivo. — `a7879f44`.
- [x] **T4** — suítes, uma por vez — ver "Verificação".
- [x] **T5** — fechamento: novidades (B1720 a B1723, D (342), F (342), topo e "Onde estamos"), spec 01, mapa (cabeçalho e linha 01), guia
  (topo e seção com roteiro), manual (6.4b), este plano.

## Execução (12/12/2026)

- **T1** — 8 cenários; vermelho medido antes do código: **0/8** (a chave não semeada; o `PUT /obrigatorios` caía no `PUT /:id` com *"Motivo de
  movimentação não encontrado"* — o ponto de atenção da medição, confirmado). **Divergência no teste:** a 1ª versão usava SAIDA_PRODUCAO na v2, que
  exige OS/projeto (recusa do motor, alheia à etapa); trocado por PERDA antes do verde.
- **T2** — `lerTiposObrigatorios` (falha aberta, filtra pela lista do servidor), `salvarTiposObrigatorios` (upsert, audita só quando muda),
  `exigirMotivoDaLista` (tipo marcado sem `motivo_id` → 400; sem motivo ativo → a outra literal); seed em `schema.js` (sem `require` do serviço: ele
  já requer `schema.js`); rotas `/obrigatorios` antes de `/:id`; a v1 confere **antes** do *"Motivo é obrigatório para saída e ajuste"*. **8/8.**
  Controle positivo (perl com âncora contada = 1, cópia no scratchpad, md5 antes/depois): **11 sabotagens, todas vermelhas pela asserção certa** —
  conferência no-op (02, 03); sem a conferência na v1 (02, 03), na v2 (02, a linha PERDA), na `/transferencias` (02, a linha TRANSFERENCIA); sem a
  literal de "sem motivo" (03); `PUT /configuracoes` aceitando a chave (07); valor corrompido falhando fechado (o cenário do corrompido); sem
  ordem/dedupe (06, a ordem); `null` contando como id (02); auditoria sempre (06, a contagem); **a conferência posta no motor** (05: *"Movimentação do
  tipo SAIDA exige…"* no serviço direto). Duas tentativas abortaram pela própria guarda (âncora multilinha contava mais de 1) e foram refeitas com
  âncora de uma linha. Vizinhos (configurações, motivos, v1, transferência): **21 arquivos, todos com saída 0**.
- **T3** — 6 cenários de tela; vermelho antes do código: **0/6**. O bloco `BlocoMotivosObrigatorios`: resumo sempre à vista e checkboxes só no
  **Alterar** — o teste da Etapa 66 (`MotivosMovimentacao.test.js`) conta os checkboxes da aba e os procura por `value`; os do bloco usam
  `data-obrigatorio` e só existem no editor. **6/6**, e o da 66 **7/7**. Controle positivo: **6 sabotagens, todas vermelhas pelo cenário certo** —
  PUT na ordem dos cliques; motivo desativado contando como ativo; **Alterar** sem `configurar`; leitura que falha virando "Desligada"; editor sem
  marcar pelo GET; mensagem genérica na recusa. Lote `Configuracoes*` + `Motivos*`: **6 suítes, 67/67**.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: os chamadores das portas manuais no client (só `MovimentacoesAlmoxarifado.js` → v2 e `MateriaisAlmoxarifado.js`
→ v1; nenhuma tela chama `/transferencias` — a transferência da tela vai pela v2 com tipo TRANSFERENCIA, também conferida); o traçado do último gesto
(marcar → registrar com texto → recusa → escolher da lista → 201 → estorno passa); a aba Geral manda só a lista fixa `CAMPOS` (a recusa da chave no
PUT genérico não a afeta).

## Verificação

- `cd server && npm run test:api` (12/12/2026): **752/754** arquivos — os 2 que falham são os de Propostas que já falhavam antes
  (`propostaBilingueTemplate`: BI-T01; `propostaPdfExigeLogin`: a lista de rotas abertas), não tocados por esta etapa.
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `motivoDaListaObrigatorio.api.test.js` **8/8**; os 21 vizinhos (configurações, motivos, v1, transferência) com saída 0.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **304 suítes, 3867/3867** (a suíte inteira terminou desta vez).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully** (CI=true).
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (nada de validação Zod, ALTER ou SQLite mudou — a chave nova é um INSERT
  OR IGNORE no seed; o pedido desta etapa lista só as suítes acima).

## Retro (4 números)

- Rodadas de correção até verde: 0 no código; 1 no **teste** (SAIDA_PRODUCAO → PERDA, acima).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 341: nenhum achado nesta etapa.

## Próxima tarefa detalhada

1. **Feature 01 — 2ª parte do motivo obrigatório: as telas escondem o *"Outro (digitar)"* do tipo obrigatório** (D (342) 1). Tela só, ~45 min.
   Contrato a consumir (pronto, não reabrir): `GET /api/almoxarifado/motivos-movimentacao/obrigatorios` → `{ tipos: string[] }` (qualquer usuário do
   módulo; falha aberta = `[]`). Telas: a **Nova Movimentação** (`MovimentacoesAlmoxarifado.js`, o select da Etapa 66 RN-09) e a **janela rápida**
   (`MateriaisAlmoxarifado.js`, estado `movMot` da 341). No tipo obrigatório: sem *"Outro (digitar)"*; o texto digitado antes de a lista chegar
   (RN-341.07) não pode virar *"Outro"* — limpar e mostrar a lista; tipo obrigatório **sem** motivo ativo (lista vazia): o aviso com a literal da
   RN-342.03 no lugar do campo de texto e o **Registrar** travado. **Pontos de atenção:** a busca dos obrigatórios que falha não pode travar nada (cai no
   comportamento de hoje — o servidor continua recusando); a transferência da Nova Movimentação usa o mesmo select; o servidor segue sendo quem decide
   (nada muda nele). Testes: Jest das duas telas (`MovimentacoesMotivoCadastro.test.js` e `MateriaisMovRapidaMotivo.test.js` são o molde) — o mock de
   `api.get` dessas suítes precisa responder `/obrigatorios` (hoje o `startsWith('/almoxarifado/motivos-movimentacao')` devolveria a lista de motivos).
2. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
3. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.
