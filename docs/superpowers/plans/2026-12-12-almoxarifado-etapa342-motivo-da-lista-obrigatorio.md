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

- [ ] **T1** — teste `server/tests/api/motivoDaListaObrigatorio.api.test.js` (vermelho): RN-342.01 a .07, com a integração pela rota
  (configurar pela rota nova → movimentar pelas três portas → estorno pela rota) e pelo serviço.
- [ ] **T2** — serviço (`motivoMovimentacao.js`: ler/gravar/conferir), seed da chave, rotas, recusa no PUT genérico. Controle positivo.
- [ ] **T3** — teste de tela `client/src/components/almoxarifado/MotivosObrigatoriosConfig.test.js` (vermelho) e o bloco na aba. Controle
  positivo.
- [ ] **T4** — suítes, uma por vez.
- [ ] **T5** — fechamento.
