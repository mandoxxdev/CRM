# Almoxarifado — Etapa 346: o motivo da lista no desbloqueio avulso (feature 01, D (341) 1, 3ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 345, item 1 (B1734). Feature 01 (🟡). Espelho da Etapa 345. Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-13_motivo-da-lista-no-desbloqueio.md` (`ea4324eb`, 1h). Letra B: **B1735** a **B1738**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 13/12/2026)

- **Rota:** `POST /api/almoxarifado/materiais/:id/desbloquear` (`auth`, `requirePermission('ajustar_estoque')`, **sem** `validate`) →
  `inspectionService.desbloquearMaterial(db, user, id, body)`: quantidade positiva, `justificativa` obrigatória (*"Justificativa é obrigatória
  para desbloqueio"*), `lote_id` (209) e o motor com `tipo: 'DESBLOQUEIO'`, `motivo: 'Desbloqueio avulso'` (fixo), **sem** 4º argumento.
  Único chamador do serviço: a rota (`extended.js:1384`).
- **Motor:** a opção `motivoIdDoCadastro` (345, `stockService.js` ~1494) grava o id nos params sem reescrever o `motivo` e não olha o tipo.
- **NC:** a liberação por não conformidade chama o motor direto com `motivo: MOTIVO_LIBERACAO_NC`; a recusa do estorno casa
  `mov.tipo === 'DESBLOQUEIO' && mov.motivo === MOTIVO_LIBERACAO_NC` (`stockService.js` ~3562). Com o `motivo` fixo do desbloqueio avulso, o
  nome do cadastro nunca chega a `motivo`.
- **`grep "Desbloqueio avulso"`** (fora dos testes): só a gravação (`inspectionService.js:548`) e um comentário da NC.
- **Cadastro:** `TIPOS_DE_MOTIVO` = rota + `ESTORNO` + `BLOQUEIO` (17). Os congelados `motivosMovimentacaoCrud` (4), (9) e (12) usam
  DESBLOQUEIO como exemplo de tipo **recusado**; (14), `motivoDoEstorno` RN-344.01 e `motivoDoBloqueio` RN-345.01 contam o `/tipos`.
- **Tela:** a mesma janela de `InspecoesAlmoxarifado.js`; `abrirAjuste` busca só para `'BLOQUEAR'` (`if (tipo !== 'BLOQUEAR') return;`);
  `bloqueioPelaLista` só é verdadeiro no BLOQUEAR; o teste "o Desbloquear não busca motivos" (`InspecoesBloqueioMotivo.test.js`) muda de
  regra. A aba: `ConfiguracoesAlmoxarifado.js:356` filtra ESTORNO e BLOQUEIO da escolha da obrigatória.
- **Tamanho:** serviço + uma entrada no cadastro + a janela (molde pronto) — cabe em 1h. Nada fica de fora por tamanho.

## Decisões

- **B1735 — DESBLOQUEIO entra como tipo de motivo** (`TIPOS_DE_MOTIVO` = rota + `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO`; `/tipos` com 18,
  DESBLOQUEIO por último) e **fica fora da escolha da lista obrigatória** (o `PUT /obrigatorios` continua recusando; a aba tira DESBLOQUEIO
  dos checkboxes). Mesma razão do B1731. **Descartado:** incluir já. Reversível.
- **B1736 — o motivo é julgado no serviço, antes do motor e da trava; o `motivo` do livro continua *"Desbloqueio avulso"*.** Mesmo molde do
  B1732: `resolverMotivoDoDesbloqueio(db, body)` (`validarMotivoDoTipo(..., 'DESBLOQUEIO')`), a justificativa vira *"Nome"* ou *"Nome —
  complemento"* e o id vai pelo 4º argumento (`motivoIdDoCadastro`). Consequência guardada por cenário: um motivo cadastrado com o nome
  *"Liberação por não conformidade"* não transforma o desbloqueio avulso numa liberação por NC — o estorno dele continua permitido.
  **Descartado:** generalizar `resolverMotivoDoBloqueio(db, body, tipo)` (mudaria a assinatura de quem já está pronto; o miolo comum vai para
  uma função interna); deixar o motor resolver (trocaria o `motivo` e casaria com a recusa da NC).
- **B1737 — o relatório *Movimentações por motivo* passa a contar o desbloqueio com motivo** (linha *Desbloqueio*), a mesma razão do B1733.
  Reversível: `tipo NOT IN (...)`.
- **B1738 — na janela, a escolha do motivo vem antes do lote na validação** (a ordem dos toasts: material/quantidade → motivo → justificativa
  → lote), a mesma ordem que o Bloquear já usa; o campo Lote do 209 continua acima na janela e não muda. **Descartado:** reordenar os campos.

## Regras (RN-346.xx)

- **RN-346.01** — O cadastro aceita DESBLOQUEIO (POST, PUT); `?tipo=DESBLOQUEIO` lista os ativos dele; `GET /tipos` = os 15 da rota +
  `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO` (18).
- **RN-346.02** — `PUT /motivos-movimentacao/obrigatorios` recusa DESBLOQUEIO com *"Tipo de movimentação inválido para motivo:
  DESBLOQUEIO"*; a aba não oferece o checkbox.
- **RN-346.03** — Desbloqueio com `motivo_id` de motivo ativo que serve a DESBLOQUEIO → 200; a linha DESBLOQUEIO grava `motivo_id`, `motivo`
  = *"Desbloqueio avulso"* e `justificativa` = *"Nome"* ou *"Nome — complemento"*; o bloqueado do material desce. Com `lote_id`, idem (o
  lote do 209 segue valendo).
- **RN-346.04** — Recusas (400, nada desbloqueado), literais da Etapa 66 (as mesmas da RN-345.04, com `DESBLOQUEIO` no *"não serve"*).
  Quantidade inválida continua primeiro.
- **RN-346.05** — Sem `motivo_id`, como antes: *"Justificativa é obrigatória para desbloqueio"*, `motivo_id` nulo.
- **RN-346.06** — O Histórico filtrado pelo motivo traz a linha DESBLOQUEIO; *Movimentações por motivo* conta-a na linha *Desbloqueio*.
- **RN-346.07** — Um motivo cadastrado com o nome *"Liberação por não conformidade"*, usado no desbloqueio avulso, grava `motivo` =
  *"Desbloqueio avulso"*, e o estorno dessa linha é aceito (não cai na recusa da liberação por NC).
- **RN-346.08** — Janela *Desbloquear material*: com motivos ativos de DESBLOQUEIO, select *"Selecionar motivo..."* + motivos + *"Outro
  (digitar)"*; motivo → *Complemento (opcional)* e envio `{ quantidade, motivo_id, justificativa?, lote_id? }`; *"Outro"* → a
  *Justificativa* de antes. Sem escolher → toast *"Escolha o motivo do desbloqueio ou "Outro (digitar)""*. Lista vazia ou busca que falha →
  só a justificativa. O Bloquear continua buscando `?tipo=BLOQUEIO`.

## Contrato (congelado)

`POST /api/almoxarifado/materiais/:id/desbloquear` — `ajustar_estoque`.

- Corpo: `{ quantidade, justificativa, lote_id? }` **ou** `{ quantidade, motivo_id, justificativa?, lote_id? }`.
- **200** `{ success: true }`. **400** com as literais da RN-346.04/05. 403/404 como hoje.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO']`.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: `motivoDoDesbloqueio.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, `resolverMotivoDoDesbloqueio`, serviço; atualizar
  os congelados. Controle positivo. — `6371efa4`.
- [x] **T2** — tela: `InspecoesDesbloqueioMotivo.test.js` (vermelho), a janela e o filtro da aba; reler o teste "o Desbloquear não busca".
  Controle positivo. — `93b722a6`.
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1735 a B1738, D (346), F (346), topo, "Onde estamos"; B1734, D (341) 1 e D (345) 1 com o desbloqueio
  resolvido), spec 01 (a linha que dizia "DESBLOQUEIO colidiria" corrigida), mapa, guia, manual (6.4b, 15.3 e 21d), este plano.

## Execução (13/12/2026)

- **T1** — 10 cenários; vermelho antes do código: **2/10** passavam (RN-346.02, a obrigatória que já recusava DESBLOQUEIO, e RN-346.05, o
  desbloqueio de texto — os dois descrevem o comportamento que fica) e **8/10 vermelhos**. `TIPOS_DE_MOTIVO` ganhou `DESBLOQUEIO`;
  `resolverMotivoDoDesbloqueio(db, body)` e `resolverMotivoDoBloqueio` passaram a chamar um miolo comum (`resolverMotivoDaRetencaoAvulsa(db, body,
  tipo)`), sem mudar a assinatura do de bloqueio; `desbloquearMaterial` o chama logo depois da quantidade (a ordem das recusas: quantidade, motivo,
  justificativa, lote) e passa `{ motivoIdDoCadastro }` ao motor só com motivo. **10/10**. Congelados que mudaram porque a regra mudou:
  `motivosMovimentacaoCrud` (4), (9) e (12) usavam DESBLOQUEIO como exemplo de tipo **recusado** (trocado por RESERVA, que continua fora) e (14);
  `motivoDoEstorno` RN-344.01 e `motivoDoBloqueio` RN-345.01 contam o `/tipos` (17 → 18). Vizinhos (um por vez): `motivosMovimentacaoCrud` 18/18,
  `motivoDoEstorno` 8/8, `motivoDoBloqueio` 8/8, `motivosMovimentacaoIntegracao` 8/8, `motivosMovimentacaoUso` 11/11, `motivoDaListaObrigatorio`
  8/8, `motivoNaMovimentacaoRapida` 5/5, `relatorioMovimentacoesPorMotivo` 8/8, `relatorioMotivoMovimentacao` 5/5, `relatorioAjustesPorMotivo` 10/10,
  `relatorioPerdasPorMotivo` 8/8, `estorno` 12/12, `estornoDesbloqueioComLote` 15/15, `bloquearIndicandoOLote` 19/19, `bloqueioSabeOLote` 25/25,
  `bloqueioGuardas` 4/4, `bloqueadoDoLote` 23/23, `lotes` 8/8, `loteRotas` 9/9. Controle positivo (âncora contada = 1, cópia no scratchpad, md5
  antes/depois iguais): **6 sabotagens, todas vermelhas no cenário certo** — o serviço sem passar a opção (346.03 ×3, 346.06, 346.07); o cadastro sem
  DESBLOQUEIO (8 cenários); o serviço sem julgar (346.03 ×3, 346.04, 346.06, 346.07); julgar contra BLOQUEIO (346.03 ×3, 346.04, 346.06, 346.07);
  o id nos params (346.03 ×3, 346.06, 346.07 — mas pela recusa *"…não os dois"* do motor, não pelo estorno); e, por isso, a 6ª: **o `motivo` do
  livro trocado pelo nome do cadastro** — derruba o RN-346.07 **pela recusa da liberação por NC** (*"Liberação por não conformidade não pode ser
  estornada pelo livro…"*), depois de o cenário ser reordenado para afirmar o estorno antes do texto (na 1ª forma, a asserção do `motivo` caía
  primeiro e a do estorno ficava sem prova).
- **T2** — 8 cenários; vermelho: **3/8** (lista vazia, busca que falha e "o Bloquear continua com a sua lista" passavam — o comportamento de antes).
  Na janela: `abrirAjuste` busca `?tipo=BLOQUEIO` ou `?tipo=DESBLOQUEIO` pelo botão; `bloqueioPelaLista` vale para os dois; rótulo *"Motivo do
  desbloqueio"* e toast *"Escolha o motivo do desbloqueio ou "Outro (digitar)""* no Desbloquear. **8/8**. O teste da 345 *"o Desbloquear não busca
  motivos"* mudou de regra: agora afirma que ele não busca os do BLOQUEIO e busca os do DESBLOQUEIO (o mock responde `[]`, então a janela fica só
  com a Justificativa). A aba: o `BlocoMotivosObrigatorios` filtra DESBLOQUEIO; cenário novo em `MotivosObrigatoriosConfig`. Vizinhos:
  `InspecoesAlmoxarifado`, `InspecoesBloqueioMotivo`, `MotivosObrigatoriosConfig`, `LotesAlmoxarifado`, `NaoConformidadesAlmoxarifado` e
  `Configuracoes*` — 85/85 e 151/151. Controle positivo: **6 sabotagens, todas vermelhas no cenário certo** — busca sempre BLOQUEIO (5); lista só
  no Bloquear (5); toast fixo (1); rótulo fixo (1); o lote fora do corpo (1, o do lote); a aba sem o filtro (1).
- **Divergência do plano:** nenhuma de regra. O plano previa "generalizar ou não" `resolverMotivoDoBloqueio`; ficou o miolo comum interno, sem
  mudar a assinatura dele.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar
sem subagentes; as revisões foram minhas: (1) **a trava** — o motivo é julgado em `desbloquearMaterial`, antes de `registrarMovimentacao` (que pega
a trava do material); dentro do motor só entra como valor no `INSERT` do livro; a guarda do desbloqueio (*"Quantidade bloqueada insuficiente"*) e o
lote do 209 não mudaram; (2) **o body** — o serviço monta os params à mão: um `motivo_id` no body nunca chega ao motor pelos params; a opção vem
só do 4º argumento, que nenhuma rota repassa do cliente; (3) **a NC** — a liberação por não conformidade chama o motor direto com
`MOTIVO_LIBERACAO_NC`, sem passar por `desbloquearMaterial`; o desbloqueio avulso grava sempre *"Desbloqueio avulso"* e o RN-346.07 prova que um
motivo cadastrado com o nome da NC não cai na recusa do estorno; (4) **o último gesto** — cadastrar DESBLOQUEIO → `?tipo=DESBLOQUEIO` → janela →
`/desbloquear` com o id (e o lote) → linha DESBLOQUEIO com o id → Histórico filtrado e *Movimentações por motivo* trazem → o estorno da linha
continua aceito (o `estorno` 12/12 e o `estornoDesbloqueioComLote` 15/15 seguem verdes); (5) **a aba** — o formulário de motivo mostra a caixa
DESBLOQUEIO (vem de `/tipos`) e o bloco da obrigatória não; (6) **corrida aceita** — o motivo desativado entre a validação e o `INSERT` grava, a
mesma janela do bloqueio (B1732) e do motor desde a Etapa 66.

## Verificação (13/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **755/757** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). Um arquivo a mais que na 345 (`motivoDoDesbloqueio`).
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **309 suítes, 3908/3908** (a suíte inteira terminou; nenhuma
  morta por memória).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (o pedido desta etapa lista só as suítes acima; nenhuma migração nem
  coluna nova — `motivo_id` já existia no livro desde a Etapa 66).

## Retro (4 números)

- Rodadas de correção até verde: 0 (os dois testes novos ficaram verdes na primeira implementação; o vermelho antes do código e as 12 sabotagens
  provam que eles sabem falhar).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima). Achado do controle positivo: o RN-346.07 tinha a asserção do estorno atrás da
  do texto (a sabotagem certa caía na asserção errada) — reordenado.
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 345: nenhum achado nesta etapa (`motivoDoBloqueio` 8/8 e `InspecoesBloqueioMotivo` 9/9
  seguem verdes).

## Próxima tarefa detalhada

O desbloqueio avulso saiu da D (341) 1. O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (341) 1, 4ª fatia: o motivo da lista na devolução** (**Almoxarifado → Devoluções → Nova devolução**). **Medir antes de
   prometer** (~1h15 a 1h30: é maior que as três anteriores). Hoje: `POST /api/almoxarifado/devolucoes` (`movimentar`, `extended.js` ~1612) →
   `returnService.registrarDevolucao`: `motivo` **obrigatório** e de uma **lista fixa no código** (`MOTIVOS` em `returnService.js:21`:
   `SOBRA_PROJETO`, `NAO_UTILIZADO`, `ITEM_ERRADO`, `DANIFICADO`, `RECUPERAVEL`, `SUCATA`), gravado em `devolucoes_almoxarifado.motivo` e repassado
   como `motivo` às pernas do motor (ENTRADA; BLOQUEIO fixo *"Devolução para quarentena"*; SUCATA; RETRABALHO). A tela
   (`DevolucoesAlmoxarifado.js`, `MOTIVOS` próprio, select `#dev-motivo`, *"Informe o motivo da devolução"*) mostra o rótulo da lista fixa.
   **Pontos de atenção:** (a) **é decisão de letra B**, não espelho: a devolução já tem uma lista (fixa); trazer o cadastro pede escolher entre
   *trocar* a lista fixa pelo cadastro (o código vira texto; a sugestão de condição/destino da tela usa o código) ou *acrescentar* o `motivo_id`
   como complemento opcional, mantendo o código — o caminho reversível é o segundo; (b) que tipo de motivo: um novo `DEVOLUCAO` em
   `TIPOS_DE_MOTIVO` (fora da obrigatória, como os três anteriores) — as pernas têm tipos diferentes e nenhuma deve julgar pelo tipo da perna;
   (c) as pernas rodam sob `naTravaDoMaterial` (Etapas 97 e 121; CLAUDE.md, devolução para Estoque) e o `INSERT … WHERE EXISTS` fica fora: o
   motivo tem de ser julgado **antes** do `INSERT` da devolução, fora da trava, e o id ir às pernas pelo 4º argumento (`motivoIdDoCadastro`), como no
   bloqueio; (d) a recusa do estorno da SUCATA casa por `referencia`, não por `motivo` — não colide; (e) a devolução de material de cliente
   (`/materiais-cliente/devolucoes`, `extended.js` ~996) é outra porta: fora da fatia, declarado.
2. **Feature 01 — as outras fatias da D (341) 1** (inventário — os ajustes nascem no fechamento da contagem, sem janela de motivo por item; não
   conformidade — a liberação grava `MOTIVO_LIBERACAO_NC`, que a recusa do estorno compara): cada uma tem tela e regra próprias.
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.

O que já está pronto e a próxima não precisa reabrir: `TIPOS_DE_MOTIVO` e `GET /tipos` (a aba mostra o tipo novo sozinha); `validarMotivoDoTipo`
(as literais da Etapa 66 para qualquer tipo) e o miolo `resolverMotivoDaRetencaoAvulsa(db, body, tipo)` (devolve `null` sem `motivo_id`); a opção
`motivoIdDoCadastro` do motor (grava o id sem reescrever o `motivo`); o filtro do bloco da obrigatória (`ConfiguracoesAlmoxarifado.js`, a mesma
linha recebe o tipo novo); o molde dos testes (`motivoDoDesbloqueio.api.test.js`, `InspecoesDesbloqueioMotivo.test.js`).
