# Frota — Etapa 13: salvar o cadastro não volta mais o Status (plano)

> **Item:** **C29** (salvar o cadastro do veículo regrava o Status do formulário), da letra C de
> [`docs/frotas/novidades-por-etapa.md`](../../frotas/novidades-por-etapa.md); "próxima tarefa detalhada" 1 do plano da Etapa 12.
> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_frota-status-do-cadastro.{txt,md}` (`d2609b48`, 45min).
>
> **Status:** **entregue** em 2026-12-01 (`d4e545d5` plano, `f3f622ef` servidor, `4b28a337` tela, `e72122c3` Fase 5, mais o fechamento).

## Fase 0 — medido (leitura do código, 2026-12-01)

- `frotasService.updateVeiculo` grava `status = data.status ?? current.status`. A página genérica (`FrotasEntityPage.handleSave`) manda
  o formulário inteiro, então o Status lido ao abrir **sempre** volta.
- Quem muda o Status com o cadastro aberto: `createManutencao` com `status: 'em_andamento'` (`UPDATE frotas_veiculos SET status =
  'manutencao'`), pelo gestor ou pelo motorista (`POST /manutencoes`). Nada põe o veículo de volta em `ativo` (fechar a manutenção não
  mexe no veículo — fora desta etapa).
- O mecanismo da Etapa 11 (`LEITURAS_DO_CADASTRO`, `lerLeiturasLidas`, `planoDasLeituras`, `erroLeituraMudou`) é **numérico**:
  `numeroDaLeituraLida` recusa texto com 400 `Leituras lidas inválidas`; o `WHERE` usa `COALESCE(campo, 0)`; `leituras_atuais` só traz
  km e horímetro. Na tela, `aoMudarLeitura` decide "mexido" com `Number(...)`.
- O Status gravado pode ser `NULL` em linha antiga (coluna `TEXT DEFAULT 'ativo'`); a tela abre esse veículo com o padrão `ativo`
  (`openEdit` só copia o que não é nulo) e o portal lê `COALESCE(status, 'ativo')`. Hoje o servidor aceita qualquer texto no Status
  (o formulário é um select com `ativo`, `manutencao`, `inativo`, `vendido` — `STATUS_VEICULO`).

## Regras de negócio

Definições (as da Etapa 11): `lido` = o Status que o formulário leu ao abrir (`leituras_lidas.status`); `enviado` = o do corpo;
`gravado` = `COALESCE(status, 'ativo')` na hora de salvar. Comparação de **texto** (aparado).

- **RN-F13.01 — o lido.** `leituras_lidas.status` é opcional. Texto não vazio = o lido (aparado; qualquer texto — um Status antigo fora da
  lista também é lido); `null`/`''` = `ativo`. Outro tipo (número, booleano, objeto, lista) → **400** `Leituras lidas inválidas`, antes de
  ler o veículo (como o km).
- **RN-F13.02 — Status não mexido não é gravado.** `enviado` ausente, `null`, `''`, ou igual ao `lido` → a coluna **não muda**. Cenário:
  veículo `ativo`, gestor abre o cadastro, alguém lança manutenção **em andamento** (veículo vai a `manutencao`), gestor salva só a cor →
  **200**, cor gravada, Status **manutencao**.
- **RN-F13.03 — mexido sobre o mesmo grava.** `enviado ≠ lido` e `gravado == lido` → grava `enviado` (ex.: fim da manutenção,
  `manutencao` → `ativo`).
- **RN-F13.04 — mexido sobre Status que mudou recusa.** `enviado ≠ lido`, `gravado ≠ lido`, `enviado ≠ gravado` → **409**
  `LEITURA_MUDOU`, **nada gravado** (nem a cor), mensagem
  `O status deste veículo mudou para Manutenção enquanto o cadastro estava aberto. Confira e salve de novo.` — o nome do Status como no
  filtro da lista (`Ativo`, `Manutenção`, `Inativo`, `Vendido`); fora da lista, o texto gravado. Com km/horímetro também em conflito, a
  mensagem é a do km (depois a do horímetro; um toast só). `leituras_atuais` passa a trazer `status` (o gravado, com `NULL` = `ativo`).
- **RN-F13.05 — o mexido que já é o gravado passa** (200).
- **RN-F13.06 — sem janela de corrida.** A conferência vai no mesmo `UPDATE` (`status = status` no não mexido; `COALESCE(status, 'ativo')
  IN (lido, enviado)` no mexido). Manutenção em andamento lançada entre a leitura do serviço e o `UPDATE` (gancho
  `_ganchos.antesDoUpdateVeiculo`) → 0 linhas → 409 com o Status de agora.
- **RN-F13.07 — o Status gravado tem de ser da lista.** O Status que **seria gravado** (mexido; ou, sem `leituras_lidas.status`, diferente
  do gravado) tem de ser `ativo`, `manutencao`, `inativo` ou `vendido` (aparado) → senão **400** `Status inválido`, nada gravado. Igual ao
  gravado passa sem conferência (um Status antigo não trava a edição do resto). Vale também no **Novo Veículo** (POST; vazio = `ativo`,
  como hoje).
- **RN-F13.08 — sem `leituras_lidas.status`, o de hoje** (API antiga; a chave parcial da RN-F11.01): o enviado grava (com a RN-F13.07),
  vazio mantém.
- **RN-F13.09 — não é autorização.** Consulta e Motorista continuam 403 no `PUT /veiculos/:id`.
- **RN-F13.10 — a tela.** Em **Veículos**, o `PUT` leva `leituras_lidas: { km_atual, horimetro_atual, status }` (o Status da linha
  aberta; nulo abre como `ativo`). No 409 `LEITURA_MUDOU`: o toast mostra a literal, a janela fica aberta; o Status **não mexido** passa a
  mostrar o de agora (`leituras_atuais.status`); o **mexido** fica como o gestor escolheu e o lido passa a ser o de agora — salvar de novo
  grava a escolha dele. "Mexido" no Status é comparação de texto (no km continua numérica).

Ordem das respostas no `PUT`: 400 `leituras_lidas` → 404 → 409 placa → 400 km/horímetro → 400 `Status inválido` → 409 `LEITURA_MUDOU`.

## Contratos congelados

`PUT /api/frotas/veiculos/:id` — corpo: o de hoje + `leituras_lidas.status?: string|null`.

| Caso | Resposta |
|---|---|
| `leituras_lidas.status` não texto/nulo | **400** `{ error: "Leituras lidas inválidas" }` |
| Status a gravar fora da lista | **400** `{ error: "Status inválido" }` |
| RN-F13.04 | **409** `{ error: "O status deste veículo mudou para <Nome> enquanto o cadastro estava aberto. Confira e salve de novo.", code: "LEITURA_MUDOU", leituras_atuais: { km_atual, horimetro_atual, status } }` |
| qualquer 409 `LEITURA_MUDOU` (km/horímetro também) | `leituras_atuais` traz os três |

`POST /api/frotas/veiculos` — Status fora da lista → **400** `{ error: "Status inválido" }`.

Tela: `ENTITY_CONFIGS.veiculos.leiturasLidas: ['km_atual', 'horimetro_atual', 'status']` e `leiturasDeTexto: ['status']`;
`FrotasEntityPage.aoMudarLeitura` compara texto nos campos de `leiturasDeTexto`.

## Tasks (sort topológico)

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor RN-F13.01–09 — `server/tests/api/frotasStatusDoCadastro.api.test.js`; ajusta as duas asserções de `leituras_atuais` de `frotasKmDoCadastroEFotoVencida` (contrato estendido) | tronco | feita, `f3f622ef` |
| T2 | Tela RN-F13.10 — `client/src/components/frotas/FrotasEtapa13.test.js`; ajusta o `leituras_lidas` esperado de `FrotasEtapa11.test.js` | galho (contrato congelado) | feita, `4b28a337` |
| T3 | Integração (no arquivo do servidor): pela rota — gestor lê a lista, o **motorista** lança manutenção em andamento (`POST /manutencoes`), gestor salva a cor → 200 e `manutencao`; gestor muda o Status para `inativo` com o lido velho → 409 → salva de novo com `leituras_atuais` → 200 `inativo` | integração | feita, `f3f622ef` (no arquivo do servidor) |

Executor: um só (fatia pequena).

## Fase 2 (revisão do plano, própria — passada única)

1. **Contratos e mensagens:** cada recusa tem literal; ordem escrita. `leituras_atuais` cresce (consumidores: a tela — que ignora chave
   desconhecida? não: `aoMudarLeitura` percorre só as chaves do lido — e dois testes da Etapa 11 com `deepStrictEqual`, ajustados).
2. **RN × spec:** a C29 pedia "pelo mesmo caminho do km"; a diferença é o texto (RN-F13.01, comparação de texto) e a lista (RN-F13.07).
3. **Galhos:** T2 depende só do contrato.
4. **Até o último gesto:**
   - Gestor abre → manutenção no meio → salva a cor → 200, `manutencao` → a lista relê e mostra o selo **manutencao**. ✔
   - Gestor abre → muda para `inativo` → manutenção no meio → salva → 409 → toast → a janela mantém `inativo`, o lido vira `manutencao` →
     salva de novo → `enviado ≠ lido`, `gravado == lido` → 200 `inativo`. ✔
   - 409 por causa do **km** com o Status não mexido e mudado no meio: o Status do formulário passa a `manutencao` (não mexido), o lido
     também → salvar de novo não volta o Status. Sem a troca do formulário, o `ativo` velho contaria como mexido e voltaria o Status na
     segunda gravação — **é o motivo da RN-F13.10 trocar o formulário**, como no km.
   - Veículo com Status `NULL`: a tela lê `ativo` (padrão do formulário), o servidor compara com `COALESCE(status,'ativo')` → não mexido,
     nada muda (a coluna continua `NULL`, que o portal já lê como `ativo`).
   - Veículo com Status antigo fora da lista (ex.: `baixado`): a tela mostra o select sem a opção (o React mantém o valor); salvar sem
     mexer → igual ao lido → passa (RN-F13.07 não confere o não gravado).

## Decisões (letra B)

- **B109** — o Status mexido sobre um que mudou **recusa** (409, como o km), em vez de gravar por cima ou de só avisar. Descartado: gravar
  o do gestor sempre (é o C29 de volta, quando ele não viu a manutenção) e recusar sempre que mudou (o não mexido não precisa recusar).
- **B110** — Status fora da lista passa a ser **400** `Status inválido` no PUT (só no que seria gravado) e no POST. Descartado: aceitar
  qualquer texto (o de hoje — o selo e os filtros não conhecem) e recusar o igual ao gravado (travaria a edição de um veículo antigo).
  Reversível: a régua mora numa função.

## Fora desta etapa

Fechar a manutenção não devolve o veículo a `ativo` (o gestor muda à mão — o de hoje); o Status do motorista e dos outros cadastros (não
há quem os mude no meio).

## Execução — divergências do plano

- **Contrato estendido, testes antigos ajustados:** dois asserts da Etapa 11 no servidor (`leituras_atuais` exato) e três na tela
  (`leituras_lidas` exato) passaram a esperar o `status` — previsto no plano (T1/T2).
- **TDD da tela:** o teste da tela foi escrito logo depois do código; o controle positivo (5 sabotagens, todas vermelhas) é a prova.
- **Status gravado `''`:** o plano dizia `COALESCE(status, 'ativo')`; o código usa `COALESCE(NULLIF(TRIM(status), ''), 'ativo')` (o
  `''` e, depois da Fase 5, os espaços também contam como ativo).

## Fase 5 (revisão adversarial, um revisor fresco, 2026-12-01)

Três lentes (RN até o último gesto, regressões dos consumidores, força dos testes). Nada Crítico nem Importante; regressões: nenhuma
(`createVeiculo`/`updateVeiculo` só pela rota de veículos; `LEITURA_MUDOU` só pela `FrotasEntityPage`; `leiturasDeTexto` só em Veículos).
Achados menores, todos reproduzidos pelo revisor e corrigidos em `e72122c3` com teste vermelho antes:

1. **Menor** — corrida (gancho) com km **e** Status mexidos e só o Status mudando no meio: o 409 juntava todos os campos conferidos e
   mostrava a mensagem do **km** com o número lido (que não mudou); o gestor não via a manutenção e a segunda gravação punha o Status
   dele por cima. **Feito:** a mensagem do campo que mudou; só sem nenhum, a do primeiro conferido.
2. **Menor** — Status gravado só com espaços (o servidor aceitava texto livre): salvar a cor sem mexer → 400 `Status inválido`.
   **Feito:** só espaços = vazio.
3. **Menor** — Status gravado com espaços nas pontas: o lido era aparado e o gravado não → o 409 se repetia a cada tentativa (e a
   mensagem saía com o texto cru). **Feito:** o gravado é aparado no JS e no `WHERE` (`TRIM`).
4. **Registrado, não mexido:** a tela compara o Status aparado; nada na aplicação manda Status com espaços, então tirar o `trim` da tela
   não derruba teste nenhum (lacuna declarada, sem efeito).

## Fechamento

- **Verificação final** (2026-12-01, depois de `e72122c3`, cada suíte sozinha): `npm run test:api` **697/701 arquivos OK** — as 4 que
  falham são as aceitas, de outra frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`,
  `propostaModeloPortao`; conferido no log que são exatamente essas); tela **270 suítes, 3490/3490**; `build` com `CI=true` **"Compiled
  successfully."**. `test:almoxarifado`/`validation`/`safealter`/`sqlite` **não rodados** (só o Frota mudou). Etapa: servidor
  `frotasStatusDoCadastro` **20/20**, os 32 arquivos de Frota do servidor com 0; tela `FrotasEtapa13` **4/4**. Controle positivo:
  servidor 12 + 4 (Fase 5) sabotagens, tela 5 — todas vermelhas no cenário que as nomeia.
- **Retro (4 números):** rodadas de correção até verde: 1 (Fase 5); achados: Fase 2 (própria) 1 tratado (troca do Status não mexido no
  409 do km — RN-F13.10), Fase 5 — 3 reais menores + 1 lacuna de teste declarada, 0 ruído; paralelismo: 0 galhos em paralelo (um
  executor), 1 revisor; defeito que escapou: — (preencher na próxima). Da Etapa 12: nenhum conhecido.

### Próxima tarefa detalhada

O módulo continua **pronto para uso** (B72) e o backlog pequeno do Frota que não depende do André ficou vazio com o C29. Por ordem:

1. **Antes de apresentar (sem código):** clicar os roteiros das Etapas 11, 12 e 13 do guia (`docs/frotas/README.md`, E29, E31, E33) num
   navegador com o servidor atual (conferir a hora de início do `npm run dev` — o nodemon já ficou dias sem recarregar).
2. **Pequena, se o André quiser (B109 deixou de fora):** concluir a manutenção devolver o veículo a `ativo`. Onde: `updateManutencao`
   (`server/services/frotas/frotasService.js`) — hoje grava o status da manutenção e não toca no veículo; `createManutencao` só põe em
   `manutencao`. **Atenção:** só devolver se o veículo ainda está `manutencao` **e** não há outra manutenção `em_andamento` do mesmo
   veículo (`UPDATE … WHERE status = 'manutencao' AND NOT EXISTS (…)`, no mesmo comando); o cadastro aberto nesse meio já está coberto
   pela RN-F13.02/04 (o Status não mexido fica; o mexido recebe o 409). É decisão de negócio (o gestor pode querer revisar antes de
   liberar) — registrar na letra B e seguir o caminho reversível.
3. **Depende do André:** os 4 veículos; a seção 3 do formulário; o consumo da máquina (D12); a tela "Novo Checklist" (C5); a pergunta do
   km menor nas telas do gestor (B36).
