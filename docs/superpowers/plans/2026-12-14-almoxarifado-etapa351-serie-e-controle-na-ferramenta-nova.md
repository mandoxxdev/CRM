# Almoxarifado — Etapa 351: nº de série e nº de controle (etiqueta) obrigatórios na ferramenta nova (linha 9 do mapa do Compras)

> Fonte: item 4 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_respostas-das-perguntas-abertas.md` (1h30, "rota + tela") e a
> "Próxima tarefa detalhada" do plano da Etapa 350 (`2026-12-14-compras-etapa350-unidade-e-peso-na-planilha.md`). Origem: linha 9 do mapa
> `specs/modulo-compras/README.md` (*"Nº de série + nº de controle (etiqueta) obrigatórios — sem resposta, pela tela de Ferramentas"*), pedido
> de 12/11/2026, img4 não salva (`specs/modulo-almoxarifado/01-cadastros-materiais/pedido-2026-11-12/README.md:18`: *"Teremos um campo para
> informar o número de série do equipamento e nosso número de controle (etiqueta)? Campos obrigatórios."*).
> **Respondido pelo André (14/12/2026), caminho reversível:** obrigatórios para a ferramenta **nova**; as já cadastradas sem os números
> continuam aparecendo, **com aviso** para completar. Spec: `specs/modulo-almoxarifado/16-ferramentas-calibracao/README.md`.
> Letra B: **B1751** (Almoxarifado) / **B146** (Compras) — conferidos os últimos: B1750 e B145.

## Medição (Fase 0, 14/12/2026)

- **Onde mora o cadastro da ferramenta: no Almoxarifado** (feature 16), não no Compras. Tabela `ferramentas_almoxarifado`
  (`server/services/almoxarifado/schema.js:2548`), rotas `POST`/`PUT /api/almoxarifado/ferramentas` (`routes/almoxarifado/extended.js:1813`,
  `:1823`, perfil `gerenciar_ferramentas`), serviço `toolService.criarFerramenta`/`atualizarFerramenta`, tela **Almoxarifado → Ferramentas**
  (`FerramentasAlmoxarifado.js`, janela *Nova ferramenta* / *Editar ferramenta*). O cadastro de material do Compras não tem ferramenta: a
  ferramenta só **aponta** opcionalmente para um material (`material_id`).
- **Campos que existem:** `codigo_patrimonio` (`TEXT UNIQUE NOT NULL`, já obrigatório na tela e no Zod `min(1)` — mas `"   "` passava no
  servidor), `numero_serie` (`TEXT`, opcional em tudo), `nome`, `tipo`… **Não existe** `numero_controle` nem "etiqueta" no código (grep do
  contrato: zero fora do plano da 350).
- **Quantas sem os números:** banco local (`server/data/database.sqlite`): **5 ferramentas, as 5 ativas, as 5 sem número de série, 0 sem
  código de patrimônio**; nenhuma série repetida. **Seed:** não há seed de ferramentas (nenhum script em `server/scripts` cria ferramenta).
- **Importação em lote de ferramentas:** não existe (só `INSERT` em `toolService.criarFerramenta`; os 19 testes que inserem direto não são
  porta). Nada a seguir do molde da 350.
- **Testes que criam ferramenta pela rota sem série:** `toolFerramentaEdicao`, `toolIntegracao`, `inspecaoFluxoMedidas` (o `toolEmprestimo:97`
  espera 403 — o perfil vem antes do corpo). Passam a mandar `numero_serie` (o dado de entrada muda pela regra; as asserções não).
- **Tela:** o Jest `FerramentasAlmoxarifado.test.js` acha o campo por `label.includes(rótulo)`; o cenário RN-175.02/03 apaga a série de FER-001
  (`'   '` → `null`) — **passa a contrariar a regra** (ver RN-351.04 e a decisão 4).

## Decisões (B1751/B146)

1. **O lugar não muda:** a ferramenta é patrimônio emprestável e calibrável do almoxarifado (configuração física, como localização), não
   cadastro de compras; os campos são exigidos **onde o cadastro está** (Almoxarifado → Ferramentas). **Limite registrado:** se a empresa
   entender ferramenta como cadastro do Compras, mudar o lugar é etapa própria.
2. **"Nº de controle (etiqueta)" = o `codigo_patrimonio` que já existe** (o código da empresa, único, já obrigatório). O rótulo passa a dizer
   *"Código de patrimônio (nº de controle da etiqueta)"*. **Descartado:** campo novo `numero_controle` — seria um segundo código da empresa
   ao lado do patrimônio, sem regra de qual vale; reversível pela coluna nova se a empresa disser que são dois números diferentes.
3. **Série obrigatória só na criação** (`POST`); o `PUT` de uma ferramenta antiga sem série continua passando sem ela (o mesmo cuidado da
   RN-330.03 com o pedido antigo).
4. **A série gravada não se apaga** pelo `PUT` (vazio/`null` numa ferramenta que tem série → 400). Sem isso a regra se contornava criando e
   apagando. Muda a RN-175.03 ("opcional vazio vai `null` e limpa") **só para a série** — dito na spec 16.
5. **Série sem unicidade:** fabricantes diferentes repetem número de série; o patrimônio já é único. **Descartado:** `UNIQUE` (recusaria
   duas ferramentas legítimas) e aviso de repetida (fica para pedido da operação).
6. **O aviso das antigas:** selo *"Completar"* na coluna Série, faixa acima da lista com a contagem e um filtro **"Sem número de série"**
   (`?sem_numero_serie=1`), e aviso dentro da janela Editar. Aviso, não trava: emprestar, calibrar e editar continuam.
7. **Os valores são aparados** no servidor (série e patrimônio): `"  "` não conta como preenchido.

## Regras (RN-351.xx)

- **RN-351.01** — `POST` sem `numero_serie` (ausente, `null` ou só espaços) → 400 `Informe o número de série da ferramenta`; nada gravado.
- **RN-351.02** — `POST` com `codigo_patrimonio` só de espaços → 400 `Informe o código de patrimônio`; série e patrimônio gravados aparados.
- **RN-351.03** — `PUT` de ferramenta **sem** série: sem a chave, com `null` ou vazio → 200 (continua sem); com valor → grava aparado (completa).
- **RN-351.04** — `PUT` de ferramenta **com** série mandando `null`/vazio → 400 `O número de série não pode ficar em branco`; omitir a chave → 200.
- **RN-351.05** — `PUT` com `codigo_patrimonio` só de espaços → 400 `Informe o código de patrimônio`.
- **RN-351.06** — `GET /ferramentas?sem_numero_serie=1` → só as ativas sem série (nula ou em branco); sem o parâmetro, todas.
- **RN-351.07** (tela) — *Nova ferramenta* sem série → `Informe o número de série da ferramenta`, sem POST; *Editar* que apaga a série
  gravada → `O número de série não pode ficar em branco`, sem PUT; a antiga sem série salva sem ela, com o aviso na janela.
- **RN-351.08** (tela) — a lista marca *"Completar"* na série vazia, mostra a faixa `N ferramenta(s) sem número de série — cadastrada(s) antes
  de o número ser obrigatório. Use Editar para completar.` e o filtro *"Sem número de série"* manda `sem_numero_serie=1`.
- **RN-351.09** (integração) — criar com série → `PUT` sem a chave → empresta → a lista com o filtro não a traz; a antiga inserida sem série
  aparece no filtro, completa pelo `PUT` e some do filtro.

## Contrato

- `POST /api/almoxarifado/ferramentas` — mesmo payload; `numero_serie` passa a ser exigido (400 literal acima). Resposta igual (`{ id }`).
- `PUT /api/almoxarifado/ferramentas/:id` — mesmo payload; recusas novas acima. Ordem: 404 → baixada (187) → patrimônio em branco → série
  apagada → `UPDATE` (409 do patrimônio duplicado como antes).
- `GET /api/almoxarifado/ferramentas` — parâmetro novo opcional `sem_numero_serie=1`. Resposta igual.

## Tasks (todas `tronco`, um executor)

1. `tronco` — teste `server/tests/api/ferramentaSerieObrigatoria.api.test.js` (RN-351.01 a 06 e 09, pela rota), vermelho antes do código.
2. `tronco` — servidor: `toolService` (criar, atualizar, filtro) + testes vizinhos com `numero_serie` no `POST`.
3. `tronco` — tela: validação, rótulo, aviso, selo, faixa e filtro + Jest (RN-351.07/08).
4. Fechamento (docs).

## Revisão do plano (Fase 2, própria)

- contratos: três literais novas, todas no teste; resposta igual;
- RN × spec: a spec 16 dizia série opcional e "opcional vazio limpa" (RN-175.03) — muda no fechamento dizendo que mudou;
- **cada RN até o último gesto:** criar (série exigida) → editar sem mexer (a tela manda os 9 campos com a série gravada: passa) → emprestar /
  devolver / calibrar / manutenção / baixa / reverter (não leem série — nada recusa) → termo (imprime `· série X` quando há) → editar a antiga
  sem série (a tela manda `numero_serie: null`; RN-351.03 aceita) → completar (some do filtro). Inspeção lê o instrumento pelo id, não pela série.

## Estado (14/12/2026)

1. [x] (`fd9a40eb`) `tronco` — teste `ferramentaSerieObrigatoria.api.test.js`, 7 cenários (RN-351.01 a 06 e 09). Vermelho antes do código:
   **7 falhas** (nenhuma recusa existia; o filtro era ignorado).
2. [x] (`fd9a40eb`) `tronco` — servidor: `toolService.criarFerramenta` (patrimônio e série aparados e exigidos), `atualizarFerramenta`
   (patrimônio em branco recusa; série apagada recusa só se havia série; a antiga grava `null`), `listarFerramentas` (`sem_numero_serie`).
   As recusas ficaram no serviço, não no Zod, para a frase literal sem o *"Dados inválidos —"*. Os testes `toolFerramentaEdicao`,
   `toolIntegracao` e `inspecaoFluxoMedidas` passam a mandar a série no `POST`; o RN-175.07 do `toolFerramentaEdicao` deixou de mandar
   `numero_serie: null` e passou a afirmar que a série fica (`'SN-9'`) — a regra mudou (decisão 4).
3. [x] (`111eee1f`) `tronco` — tela: rótulo, asterisco, recusas, aviso na janela, selo, faixa e caixa; 5 cenários Jest novos. O código veio
   antes do teste nesta task (a ordem TDD não foi seguida); compensado pelo controle positivo abaixo, todo vermelho. O RN-175.02/03 da tela
   passou a provar o "vazio = null" pelo Tipo; o "Nova ferramenta continua cadastrando" passou a preencher a série.
4. [x] Fechamento (docs) — ver o commit de fechamento.

**Divergências do plano:** nenhuma de regra. **A medição da Fase 0 errou um arquivo:** a lista dos testes que criavam ferramenta pela rota
sem série dizia três; eram **quatro** — o `auditoriaDoAtoCadastros` monta a URL com `${api}/ferramentas` e o grep procurou o caminho
literal. A suíte completa pegou (759/762, os seis cenários RN-12 de ferramenta no 400) e o teste passou a mandar a série (`0e0e9b7b`). Medido na Fase 0 e confirmado: não há importação em lote de ferramentas (o ponto de atenção do
plano da 350 não se aplica).

## Controles positivos (cópia + md5; restaurados por cópia, md5 conferido igual ao pós-conserto)

Servidor (`toolService.js`, pós-conserto `7aa69eba…`), **8 sabotagens, 8 caíram**: S1 sem a recusa da série no POST → 351.01; S2 sem a do
patrimônio no POST → 351.02; S3 PUT deixa apagar → 351.04; S4 PUT recusa também a antiga → 351.03; S5 filtro ignorado → 351.06 e 351.09; S6
sem aparar no POST → 351.02; S7 sem a do patrimônio no PUT → 351.05; S8 sem aparar a série no PUT → 351.03.

Tela (`FerramentasAlmoxarifado.js`, pós-conserto `70137167…`), **8 sabotagens, 8 caíram** (lidas pela linha `● describe › teste`): C1 sem a
recusa na nova; C2 sem a do Editar; C3 contagem zero; C4 selo em toda linha; C5 filtro não mandado; C6 série sempre exigida (sem o aviso da
antiga); C7 faixa com zero; C8 rótulo antigo.

## Revisão (Fase 5, própria)

(1) antiga com série só de espaços no banco: a tela a trata como sem série (aviso), o PUT com vazio grava `null` — coberto pelo RN-351.06 no
filtro e pela régua `aparado` no PUT; (2) baixada: o 400 da 187 continua antes das recusas novas (ordem do contrato); (3) 409 do patrimônio
duplicado continua (as recusas novas não casam o `UNIQUE`); (4) quem não gerencia ferramentas vê a faixa *"Use Editar para completar"* sem ter
o Editar — limitação declarada (D (351) 4), não defeito de regra; (5) a auditoria da edição grava o corpo já aparado. Nenhum achado de código.

## Retro em 4 números

- Rodadas de correção até verde: 1 no servidor; 2 na tela (a primeira rodada do Jest falhou por um rótulo quebrado pela substituição em perl
  — `$1{` lido como hash — corrigido antes do commit).
- Achados da revisão própria: 0 de código; 1 de limitação (item 4).
- Paralelismo: 0 galhos (instrução: sem subagentes).
- Defeito que escapou: preencher na etapa seguinte. (Da 350: nenhum achado nesta etapa.)

## Próxima tarefa detalhada

A estimativa de 14/12 (`estimativa_2026-12-14_respostas-das-perguntas-abertas`) está toda feita (itens 1 a 4). A próxima vem do mapa do
Compras (`specs/modulo-compras/README.md`, fila "O que ainda não existe" e as linhas abertas) ou de pedido novo do André — **medir antes de
prometer** (Fase 0) e estimar (skill `estimativa-de-tarefas`).

Se a empresa responder a **B1751**:
- *"são dois números diferentes"* → coluna nova `numero_controle` em `ferramentas_almoxarifado` (`safeAlter`), exigida no `POST` como a série
  (o molde é `criarFerramenta`), rótulo do patrimônio volta a *"Código de patrimônio"*; as antigas ganham o mesmo selo/faixa.
- *"a ferramenta é cadastro do Compras"* → etapa própria: portas `/api/compras/ferramentas` com o portão do Compras e a tela no Compras; o
  Almoxarifado fica com empréstimo/calibração (consulta do cadastro).
- *"a série tem de ser única"* → índice parcial `UNIQUE` em `numero_serie` não vazio **depois** de medir as repetidas em produção (letra A).

## Testes medidos (14/12/2026)

- `ferramentaSerieObrigatoria` **7/7**; `FerramentasAlmoxarifado.test.js` **69/69**.
- Vizinhos, um a um (todos saída 0): toolFerramentaEdicao 8/8, toolIntegracao 1/1, inspecaoFluxoMedidas 9/9, toolEmprestimo 12/12,
  termoFerramentaPontaAPonta 12/12, termoFerramentaEmprestimo 13/13, termoFerramentaVerificacao 16/16, termoFerramentaVersao 10/10,
  toolBaixadaERestricaoIntegracao 4/4, toolBaixadaNaoCalibraNemEdita 17/17, toolCalibracao 10/10, toolEmprestimoVencido 1/1, toolFundacao 3/3,
  toolManutencao 15/15, toolManutencaoRetorno 17/17, toolOcorrencia 9/9, ferramentasListaSemColaborador 4/4, toolRestricaoDaManutencao 17/17,
  validadesNoDiaLocal 10/10, filtrosDaFabricaEAlmoxarifado 15/15; Jest ConferenciaEstoque + datasDoChat 45/45.
- `npm run test:api` (depois de `111eee1f`): **759/762 arquivos OK**. Falharam: `propostaBilingueTemplate` (BI-T01) e `propostaPdfExigeLogin`
  (rotas /api abertas), de Propostas, já falhando antes; e `auditoriaDoAtoCadastros` (6 cenários de ferramenta no 400 da série) — corrigido em
  `0e0e9b7b`, **16/16** sozinho. A suíte inteira **não** foi rodada de novo depois da correção.
- `npm run test:almoxarifado`: **44/44**.
- Jest completo do client (`--maxWorkers=2`): **interrompido pelo sistema por falta de memória** — 229 suítes `PASS` e nenhuma `FAIL` até ali;
  não foi reiniciado.
- `CI=true npx react-scripts build`: compilou (warning vira erro com CI=true).
- **Não rodados:** validation/safealter/sqlite — nada do schema mudou.
