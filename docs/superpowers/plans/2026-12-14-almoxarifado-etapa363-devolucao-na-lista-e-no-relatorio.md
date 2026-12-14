# Almoxarifado — Etapa 363: a devolução de EPI na lista Entregas e no relatório "EPI por colaborador"

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 362 (`2026-12-14-almoxarifado-etapa362-devolucao-de-epi.md`), **D (362) 3**. Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_devolucao-epi-na-lista-reabrir-os-lote-bloqueado.md` (item 1, 1h30). Feature 25 (entrega de
> EPI). Letra B: **B1798** a **B1800** (`docs/almoxarifado-novidades-por-etapa.md`). Execução sem subagentes (pedido desta etapa): as revisões
> das Fases 2 e 5 são minhas.

## Medição (Fase 0, 14/12/2026)

- `epiService.COLUNAS_LISTA` é **compartilhada** entre `listarEntregas` e `fichaDoColaborador`; a ficha já faz o `LEFT JOIN
  devolucoes_epi_almoxarifado dv` e acrescenta `dv.devolvido_em` (Etapa 362). Pôr a coluna em `COLUNAS_LISTA` duplicaria a da ficha.
- `filtroDasEntregas` (alias `e`) é a fonte única de `listarEntregas` e de `reportService.relatorioEPIPorColaborador` (Etapa 181, I1). A condição
  "ainda com o colaborador" mora em `epiTroca.AINDA_COM_O_COLABORADOR_SQL` (`NOT EXISTS (… dv WHERE dv.entrega_id = e.id)`).
- O relatório tem SELECT próprio; a planilha e a tela convertem para Brasília só o formato `AAAA-MM-DD HH:MM:SS` (`instanteDoBancoNoFuso`, o
  `RE_DATA_HORA` da tela) — por isso o `criado_em` sai por `strftime`.
- O `params` do registro só aceita `select` com `opcoes_url` (rota do cliente): uma lista fixa (Com o colaborador / Devolvida) não tem molde.
- Testes que travam listas: `relatorioEpiPorColaborador` (14 colunas e 4 params), `epiPontaAPonta` (`CHAVES_LISTA` da lista e, derivada dela, a
  da ficha), `epiFichaConfirmacao` (só a ficha — `CHAVES_LISTA` ali representa `COLUNAS_LISTA`, que não muda).

## Decisões

- **B1798** — `devolvido_em` entra **só no SELECT de `listarEntregas`** (LEFT JOIN `dv`), instante ISO ou `null`. **Descartado:** pôr em
  `COLUNAS_LISTA` (a ficha ganharia a coluna duas vezes).
- **B1799** — filtro `situacao` em `filtroDasEntregas`: `COM_O_COLABORADOR` = `AINDA_COM_O_COLABORADOR_SQL` (importado, não reescrito);
  `DEVOLVIDA` = `NOT (…)`. Outro valor é **ignorado** (a mesma régua do dia inválido). Vale para a lista e para o relatório pela mesma fonte.
- **B1800** — o relatório ganha a coluna 15, **Devolvido em**, no mesmo formato de **Entregue em** (data e hora de Brasília; vazia se não
  devolvida). O filtro de situação **não** aparece na tela de Relatórios (o registro só tem `select` com rota de opções; criar uma rota de
  opções fixas para isto é desproporcional) — a rota do relatório aceita `?situacao=` pela fonte única. **Descartado:** só o dia (destoaria da
  coluna vizinha); um filtro na tela de Relatórios (molde novo).

## Regras (RN-363.xx)

- **RN-363.01** — `GET /epi/entregas` devolve `devolvido_em` em cada linha (ISO | `null`); a ficha continua com as mesmas chaves (sem duplicar).
- **RN-363.02** — `situacao=COM_O_COLABORADOR` traz só as não devolvidas; `DEVOLVIDA`, só as devolvidas; valor inválido ou ausente, todas. Combina
  com os outros filtros (AND).
- **RN-363.03** — relatório `epi-colaborador`: 15 colunas, a última `devolvido_em` / *Devolvido em*; consulta em `AAAA-MM-DD HH:MM:SS` (UTC do
  banco) ou `null`; a planilha em Brasília; `?situacao=` filtra igual à lista.
- **RN-363.04** — tela **Entregas**: coluna **Devolvido em** (dia de Brasília ou —) e o filtro **Situação** (*Todas as situações* / *Com o
  colaborador* / *Devolvidas*), mandado como `situacao`.

## Contrato (congelado)

- `GET /api/almoxarifado/epi/entregas?situacao=COM_O_COLABORADOR|DEVOLVIDA` → cada linha + `devolvido_em`. Permissão sem mudança (`entregar_epi`).
- `GET /api/almoxarifado/relatorios/epi-colaborador[?situacao=…]` e `/export` → + coluna `devolvido_em` (rótulo *Devolvido em*).

## Tasks (todas `tronco`, uma pessoa)

- [x] **T1** (`672ba1be`) — servidor: testes vermelhos (`relatorioEpiPorColaborador` 14→15 e `epiDevolucaoNaLista.api.test.js`), `filtroDasEntregas`,
  `listarEntregas`, relatório, registro; `CHAVES_LISTA` de `epiPontaAPonta`. Controle positivo.
- [x] **T2** (`f0ea64f9`) — tela `EpiAlmoxarifado`: coluna e filtro, Jest vermelho antes. Controle positivo.
- [x] **T3** (os vizinhos antes de cada commit; o fechamento) — vizinhos (`grep -l`) e fechamento.

## Fase 2 — revisão do plano (minha)

- *Erros com literal:* não há recusa nova (filtro inválido é ignorado, como o dia).
- *RN até o último gesto:* filtrar → a lista; **Ficha** pela linha continua abrindo (sem mudança); **Verificar integridade** não lê a devolução
  (a entrega segue íntegra, RN-362.10); o relatório e a planilha. Nenhum gesto posterior recusa.
- *Achado:* o `DEVOLVIDA` como `NOT (NOT EXISTS …)` depende de a constante ser uma expressão só — envolvida em parênteses no `NOT (…)`.

## Execução (14/12/2026)

- **T1 — `672ba1be`.** `epiDevolucaoNaLista.api.test.js` nasceu vermelho (5 de 6 — o 6º, "a ficha continua com as chaves dela", é guarda de
  regressão e passava antes, como devia); `relatorioEpiPorColaborador` vermelho em 4 (as 15 colunas); `epiPontaAPonta` vermelho na lista. Depois
  **6/6**, **12/12**, **11/11**. Controle positivo — 5 sabotagens, todas vermelhas no cenário certo, md5 de volta: lista sem a coluna (RN-363.01),
  `DEVOLVIDA` invertida e `COM_O_COLABORADOR` ignorado (RN-363.02 e o `?situacao=` do relatório), relatório sem a coluna e com o ISO cru
  (RN-363.03, consulta e planilha).
- **Vizinhos (servidor):** 90 arquivos — `grep -l` de `epi/entregas`, `filtroDasEntregas`, `listarEntregas`, `epi-colaborador`, `reportRegistry`,
  `reportService`, `RELATORIOS`, `/relatorios`, `epiTroca`, `epiService`, `devolucoes_epi` + `epi*` e `relatorio*`. **89/90** na primeira rodada:
  `epiIntegridade` trava a lista de chaves de `GET /epi/entregas` e o plano não a nomeava (só `epiPontaAPonta` e `epiFichaConfirmacao`) — atualizada
  no mesmo commit (**17/17**). Com ela, 90/90.
- **T2 — `f0ea64f9`.** Jest vermelho antes (2); depois **35/35** em `EpiAlmoxarifado`. 4 sabotagens (coluna sempre traço, coluna com a data da
  entrega, valor errado da opção, filtro fora do estado) — todas vermelhas. Vizinhos do client (`grep -l epi-colaborador|EpiAlmoxarifado|epi/entregas`
  + `fichaEpiPdf`): 9 suítes, **261/261**.

### Divergências do plano

- **`epiFichaConfirmacao` não mudou:** a `CHAVES_LISTA` dele representa `COLUNAS_LISTA` (só para derivar a da ficha), que esta etapa não tocou. O
  plano da 362 mandava atualizar "as duas listas" — só a de `epiPontaAPonta` (que testa a rota da lista) e a de `epiIntegridade` (não nomeada) mudaram.
- **O relatório mostra data e hora**, não só o dia (o plano da 362 dizia "dia de Brasília"): a coluna vizinha *Entregue em* é data e hora, e o formato
  do banco é o que a tela e a planilha convertem (**B1800**).

### Fase 5 — revisão adversarial (minha)

- *Correção da RN:* `NOT (NOT EXISTS …)` com o parêntese — sem ele, `NOT NOT EXISTS` também valeria em SQLite, mas uma futura condição com `AND`
  quebraria; o parêntese fica. Uma entrega tem no máximo uma devolução (`entrega_id` UNIQUE), então o LEFT JOIN não duplica linha — medido no teste
  (3 entregas → 3 linhas com `situacao` inválido).
- *Autorização:* sem mudança (a lista e o relatório continuam de `entregar_epi`); o filtro não abre dado novo.
- *Este teste passaria com a feature quebrada?* As 9 sabotagens respondem que não.
- Nenhum achado reproduzido.

### Retro (4 números)

- Rodadas de correção até verde: **0** (a lista de `epiIntegridade` era mudança de contrato, não defeito).
- Achados: **1** real (a lista travada que o plano não nomeava, pela varredura dos vizinhos), **0** ruído.
- Paralelismo: **0** galhos (execução de uma pessoa).
- Defeito que escapou da 362: **nenhum** encontrado.

## Verificação final

As suítes inteiras rodam **uma vez, no fim da Etapa 364** (pedido desta rodada: as duas etapas e depois a verificação, uma por vez). Os números
estão no plano da 364 (`2026-12-14-almoxarifado-etapa364-*.md`, seção "Verificação final").

## Próxima tarefa detalhada — Etapa 364: reabrir a OS reserva de novo (C427) e a reserva sobre lote bloqueado (B141 (3) do Compras)

**Por quê esta.** Itens 2 e 3 da estimativa de 14/12 (à noite), `estimativa_2026-12-14_devolucao-epi-na-lista-reabrir-os-lote-bloqueado.md`.

- **(a) C427** (`docs/almoxarifado-novidades-por-etapa.md`): reabrir uma OS cancelada ou concluída não reserva de novo o material dela. Medir antes:
  quem cancela e reabre a OS (rota do Comercial), como as reservas da OS são soltas no cancelamento, como a Etapa 335 converte reservas. Quem
  reserva pega a trava por material (`comLockDosMateriais`/`naTravaDoMaterial`) e confere a seção; reserva o livre até o comprado; sem livre, só avisa.
  Teste de corrida no molde do gancho do CLAUDE.md se a reserva disputar o livre.
- **(b) B141 (3)** (linha 48 de `specs/modulo-compras/README.md` e a B141 de `docs/compras-novidades-por-etapa.md`): a reserva de outro dono sobre
  um lote bloqueado conta duas vezes. **Reproduzir antes** com teste vermelho; se não reproduzir, registrar o cenário.
