# Almoxarifado — Etapa 362: devolução de EPI (volta para a Quarentena)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 361 (`2026-12-14-almoxarifado-etapa361-validade-de-uso-do-epi.md`). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_lista-obrigatoria-e-epi.md` (item 3, 2h30). Feature 25 (entrega de EPI), item *"Devolução de
> EPI"*, fora desde a 178 (**B1167**). Respostas do André (14/12): volta para a **Quarentena**; a ficha (tela e PDF) marca *"devolvido em"*;
> tabela própria append-only com `INSERT … WHERE NOT EXISTS`; o alerta de troca deixa de mostrar a devolvida; só devolução **total**; perfil
> medido. Letra B: **B1790** a **B1797** (`docs/almoxarifado-novidades-por-etapa.md`). Execução sem subagentes (pedido desta etapa): as revisões
> das Fases 2 e 5 são minhas.

## Medição (Fase 0, 14/12/2026)

- **Devolução comum para a Quarentena** (`returnService.registrarDevolucao`, Etapa 97): duas pernas no motor — `ENTRADA_DEVOLUCAO` (credita o
  físico) e `BLOQUEIO` (motivo *"Devolução para quarentena"*), as duas com `referencia = DEV-<id>` e rodando **sob uma** `naTravaDoMaterial`
  (entre as pernas, uma separação levava o que a entrada acabou de creditar). A linha da devolução (`devolucoes_material_almoxarifado`) nasce
  **antes** das pernas (precisa do id para a referência) e é **apagada** na compensação — não serve de molde para uma tabela append-only.
- **A referência `DEV-<n>`** é reservada no motor (`registrarMovimentacao`: só `opcoes.daDevolucao` grava `ENTRADA_DEVOLUCAO` com ela, Etapa
  117) e é por ela que o estorno reconhece a entrada da devolução (`devolucaoDaEntrada`). A referência é gravada no **mesmo** `INSERT` do livro
  — é atômica com a linha (o mesmo argumento do `SUC-<id>` da Etapa 69).
- **O claim do estorno roda FORA da trava** (`cancelarMovimentacao`: guardas → claim `UPDATE … WHERE cancelado = 0` → só então
  `naTravaDoMaterial` para o efeito). Uma guarda que dependesse de uma linha gravada **depois** das pernas deixaria uma janela: o estorno da
  entrada reivindicado entre a perna e a linha esperaria a trava e depois debitaria o físico com o bloqueio de pé (disponível negativo).
  Por isso a guarda desta etapa casa pela **referência** da própria perna, não pela tabela da devolução.
- **A recusa antiga** (Etapa 178, C2): `MSG_ESTORNO_SAIDA_EPI` (estorno pelo livro) e `MSG_DEVOLUCAO_SAIDA_EPI` (devolução comum) casam pelo
  vínculo `entregas_epi_almoxarifado.movimentacao_id` — continuam valendo para a entrega devolvida (nada a mudar).
- **Perfil:** `entregar_epi` e `movimentar` (a ação da devolução comum) têm hoje **os mesmos** perfis (ADMINISTRADOR, ALMOXARIFE —
  `permissions.js`). A ficha, onde o botão mora, já é só de `entregar_epi` (Etapa 178, Fase 5): a devolução fica na mesma ação.
- **Motivo da lista obrigatória** (Etapas 342/360): é conferido pelos **serviços** (`exigirMotivoDaLista` em `returnService`,
  `inspectionService`), não pelo motor — as pernas da devolução de EPI não são barradas por ele.
- **Ficha / PDF / alerta:** `fichaDoColaborador` (LEFT JOIN da evidência), `montarFichaEpi`/`trocaDaEntrega` (molde da linha do PDF),
  `epiTroca.AINDA_COM_O_COLABORADOR_SQL` (`'1 = 1'`, o gancho deixado pela 361).

## Decisões

- **B1790** — **porta própria**: `POST /api/almoxarifado/epi/entregas/:id/devolucao` (corpo `{ observacao? }`), ação `entregar_epi`. O botão
  **Devolver** fica na **Ficha por colaborador**, na coluna nova *Devolução*. **Descartado:** reaproveitar a tela de Devoluções (ela pediria
  a saída, e a saída da entrega continua recusada lá — a ficha não ficaria sabendo).
- **B1791** — **Quarentena = as duas pernas da devolução comum**: `ENTRADA_DEVOLUCAO` + `BLOQUEIO` (motivo *"Devolução de EPI para
  quarentena"*) da quantidade inteira, com `referencia = DEVEPI-…` (o número da devolução) e `documento_vinculado` = o número da entrega, sob
  **uma** `naTravaDoMaterial`. Justificativa *"Devolução de EPI <número da entrega>"* — sem o nome do colaborador (a regra da Etapa 181). A
  liberação depois é o **Desbloqueio** de sempre. **Descartado:** gravar uma linha em `devolucoes_material_almoxarifado` (ela é apagada na
  compensação, não é append-only, e a régua da devolução viva passaria a contar a saída do EPI em lugares que hoje a recusam).
- **B1792** — **tabela própria append-only** `devolucoes_epi_almoxarifado` (sem UPDATE e sem DELETE, triggers; `entrega_id` UNIQUE), gravada
  **depois** das pernas, dentro da mesma seção, por `INSERT … SELECT … WHERE NOT EXISTS (devolução da mesma entrega)`. A segunda devolução da
  mesma entrega é recusada com 409 *"A entrega <número> já foi devolvida em dd/mm/aaaa"* — conferida dentro da trava **antes** das pernas
  (nada se move), e o `WHERE NOT EXISTS` + o UNIQUE seguram o resto. **Sem HMAC** na devolução: a entrega continua íntegra e verificável; o
  registro da devolução não é prova assinada (não há assinatura do colaborador na devolução). **Descartado:** assinatura na devolução (não
  foi pedida; reversível acrescentando a evidência com outro `contexto`).
- **B1793** — **só a devolução total** (a quantidade inteira da entrega). A parcial fica como limite (**D (362)**).
- **B1794** — **as pernas da devolução de EPI não se estornam pelo livro** (*"Movimento da devolução de EPI não pode ser estornado pelo livro —
  a ficha do colaborador continuaria dizendo que devolveu"*): a guarda casa pela referência `DEVEPI-` da própria perna, que o motor **reserva**
  (*"A referência <ref> é reservada às devoluções de EPI — ela só é registrada pela devolução na ficha de EPI."*). Tirar o EPI da quarentena é
  o **Desbloqueio**. Só a compensação da própria devolução passa. **Descartado:** casar pela tabela da devolução (janela do claim fora da
  trava, medida acima).
- **B1795** — **a entrega já devolvida, quando alguém tenta estornar a saída dela**: a mesma recusa de antes (`MSG_ESTORNO_SAIDA_EPI`), e a
  devolução comum também (`MSG_DEVOLUCAO_SAIDA_EPI`). Estornar a saída devolvida creditaria o EPI **de novo** (já voltou pela quarentena).
  **Reversível:** uma literal própria para a devolvida. **Descartado:** liberar o estorno da saída depois da devolução.
- **B1796** — **a ficha** ganha `devolvido_em` por entrega (instante ISO ou `null`); a tela mostra *"Devolvido em dd/mm/aaaa"* na coluna
  *Devolução* (ou o botão **Devolver**) e, na entrega devolvida, a troca não sai como *(vencida)*; o PDF ganha a linha *"Devolvido em:
  dd/mm/aaaa"* no bloco da evidência. A lista **Entregas** e o relatório *EPI por colaborador* não mudam (limite).
- **B1797** — **o alerta de troca** deixa de mostrar a entrega devolvida: `AINDA_COM_O_COLABORADOR_SQL` = `NOT EXISTS (devolução da entrega)`.
  A entrega mais antiga continua substituída pela mais recente (devolvida ou não) — devolver a troca não ressuscita o alerta da anterior.

## Regras (RN-362.xx)

- **RN-362.01** — a rota exige `entregar_epi`: ADMINISTRADOR e ALMOXARIFE devolvem; PRODUCAO, COMPRAS e GESTOR → 403, nada gravado.
- **RN-362.02** — a devolução total: físico +q, bloqueado +q, disponível igual; duas linhas no livro (`ENTRADA_DEVOLUCAO`, `BLOQUEIO`) com
  `referencia` = número `DEVEPI-…` da devolução; a linha da devolução guarda os dois ids; 201 com `{ id, numero, entrega_id, entrega_numero,
  quantidade, devolvido_em, movimentacao_entrada_id, movimentacao_bloqueio_id }`.
- **RN-362.03** — uma vez só: a segunda → 409 *"A entrega <número> já foi devolvida em dd/mm/aaaa"*, nada no livro; **corrida** (a segunda
  disparada enquanto a primeira segura a gravação) → uma devolução, duas pernas.
- **RN-362.04** — a ficha devolve `devolvido_em` (instante ISO | `null`) em cada entrega; a tabela é append-only (UPDATE/DELETE abortam).
- **RN-362.05** — o alerta de troca não mostra a entrega devolvida.
- **RN-362.06** — a saída da entrega (devolvida ou não) continua recusada no estorno e na devolução comum, com as literais de antes.
- **RN-362.07** — as pernas não se estornam pelo livro (literal da B1794); a referência `DEVEPI-` digitada noutra porta → 400 (literal da
  B1794); **corrida** devolução × estorno: o estorno da entrada disparado enquanto a devolução segura a gravação é recusado e o saldo fecha.
- **RN-362.08** — compensação: falhou a gravação depois das pernas → as duas estornadas (compensação), nada da devolução gravado, físico e
  bloqueado de volta, 500 *"Não foi possível gravar a devolução de EPI — nada foi gravado: o EPI voltou a constar como entregue. Pode tentar
  de novo. (<causa>)"*.
- **RN-362.09** — recusas: entrega inexistente → 404 *"Entrega de EPI #<id> não encontrada"*; observação > 500 → 400 *"Observação deve ter
  no máximo 500 caracteres"*; EPI hoje com série/lote → 400 *"EPI <código> com controle de série/lote não é suportado nesta etapa"*.
- **RN-362.10** — depois da devolução a entrega continua íntegra (`/verificar`) e a cadeia também.
- **RN-362.11** — telas: coluna *Devolução* na ficha (botão **Devolver** com confirmação / *"Devolvido em dd/mm/aaaa"*), troca da devolvida sem
  *(vencida)*, PDF com a linha *"Devolvido em: dd/mm/aaaa"*.

## Contrato (congelado)

- `POST /api/almoxarifado/epi/entregas/:id/devolucao` — `{ observacao?: string ≤ 500 }` → **201** `{ id, numero, entrega_id, entrega_numero,
  quantidade, devolvido_em, movimentacao_entrada_id, movimentacao_bloqueio_id }`; **404**, **409**, **400**, **403**, **500** com as
  literais das RN.
- `GET /api/almoxarifado/epi/ficha/:colaborador_id` → cada entrega ganha `devolvido_em` (string ISO | `null`) — mudança de contrato
  (`CHAVES_FICHA` em `epiFichaConfirmacao`/`epiPontaAPonta` e a fixture `fichaEpi.rota.json`).

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** (`7d5c6797`) — servidor: `epiDevolucao.api.test.js` (vermelho), tabela, motor (referência reservada + guarda do estorno), serviço, rota, ficha,
  alerta; listas de chaves. Controle positivo.
- [x] **T2** (`b8d71d89`) — telas: descritor/PDF (`fichaEpiPdf`), ficha (`EpiAlmoxarifado`), com Jest (vermelho antes). Controle positivo.
- [x] **T3** (os vizinhos antes do commit; as suítes inteiras abaixo) — vizinhos e suítes inteiras.
- [x] **T4** (o commit de fechamento) — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Fase 2 — revisão do plano (minha)

- *Os contratos cobrem os erros com literal?* Sim — 403/404/409/400/500 com texto. Acrescentado o 400 da referência reservada.
- *As RN batem com a spec?* A spec dizia *"para onde vai o EPI usado?"* (B1167): respondido pelo André (Quarentena).
- *Cada RN até o último gesto:* devolver → (a) Desbloqueio da quarentena: é o gesto comum, não lê a referência — passa; (b) estorno da
  entrada/bloqueio: recusado (B1794); (c) estorno da saída: recusado (B1795); (d) a ficha e o PDF: `devolvido_em`; (e) o alerta: some; (f) o
  relatório EPI por colaborador: continua listando a entrega (sem a devolução — limite declarado). Nenhum gesto posterior recusa o que a
  devolução autorizou.
- *Achado da revisão:* a compensação roda `cancelarMovimentacao` **dentro** da trava — ela pega `naTravaDoMaterial` (passa direto no mesmo
  contexto) e, sem requisição, não chama o recálculo que pega `comLockDosMateriais`. Teste dedicado (RN-362.08) prova que não trava.

## Execução (14/12/2026)

- **T1 — `7d5c6797`.** `epiDevolucao.api.test.js` nasceu vermelho (rota inexistente: 404 em tudo; as corridas penduradas no gancho que não existia);
  depois **14/14** (as 2 falhas da primeira rodada verde eram do teste: a ordem do livro sem `ORDER BY` e as linhas `ESTORNO` da compensação, que
  herdam a referência `DEVEPI-`). Controle positivo — 7 sabotagens do servidor, todas vermelhas no cenário certo, md5 de volta ao pós-conserto: sem a
  conferência "já devolvida" na trava (a 409 simples e a corrida), sem a guarda do estorno (as duas da RN-362.07), sem a reserva da referência, o
  alerta ignorando a devolução, **sem a trava** (a corrida da dupla devolução), sem a compensação, a ficha sem `devolvido_em`. Vizinhos: **307/307**
  arquivos (`grep -l` de `epi/entregas`, `epi/ficha`, `epiTroca`, `epiService`, `/cancelar`, `cancelarMovimentacao`, `referencia:` + os nomes
  `epi*`, `devolu*`, `quarent*`, `estorno*`, `ficha*`, `alerta*`, `evidencia*`, `termo*`, `relatorioEpi*`, `historicoEntrega*`). Listas travadas
  atualizadas no mesmo commit: `CHAVES_FICHA` de `epiFichaConfirmacao` e `epiPontaAPonta` e a fixture `fichaEpi.rota.json` (à mão, LF).
- **T2 — `b8d71d89`.** Jest vermelho antes (3 da tela); 7 sabotagens (devolvida *(vencida)*, PDF sem a linha, altura sem a linha, dia UTC, botão
  sempre, sem reler a ficha, sem confirmação) — todas vermelhas. Vizinhos do client (`grep -l fichaEpi|EpiAlmoxarifado|fichaEpi.rota`): 8 suítes,
  **229/229**.

### Divergências do plano

- **A sabotagem da altura do PDF não caiu no primeiro teste** (6 entregas devolvidas com imagem cabiam por acaso). Achado do controle positivo:
  o teste foi reescrito para varrer 0 a 20 entregas antes das devolvidas — a régua do rodapé (287 mm) pega a devolvida que começa entre 245 e 247.
- **A linha da compensação no livro:** os `ESTORNO` da compensação levam a referência `DEVEPI-…` (o estorno copia a referência). Inofensivo — estorno
  de estorno já é recusado —, mas quem filtrar o livro por `DEVEPI-` vê 4 linhas numa devolução compensada (2 pernas canceladas + 2 estornos).
- **A suíte inteira achou o que os vizinhos não acharam:** `auditLabels.api.test.js` varre os verbos de auditoria gravados em **todos** os
  serviços e caiu com *"verbos gravaveis sem rotulo: [\"DEVOLUCAO_EPI\"]"* — a Auditoria mostraria o verbo cru. O `grep -l` dos vizinhos procurava
  rota e serviço tocados, não o verbo novo. Corrigido em `1918b3eb` (`auditLabels.js`: *"Devolução de EPI"*); o próprio vermelho da suíte é o controle
  positivo, e o arquivo deu 14/14 depois. Lição: verbo novo de auditoria entra no `grep -l` (`registrarAuditoria`).
- **Revisões (Fases 2 e 5) feitas pelo próprio executor**, sem subagentes, como pedido.

### Fase 5 — revisão adversarial (minha)

- *Correção da RN:* a guarda do estorno pela referência tem a mesma propriedade do `SUC-<id>` (atômica com a linha) — provada pela corrida
  RN-362.07 (sem a guarda, o estorno da entrada passa: 200). A recusa da saída continua pelo vínculo da entrega (RN-362.06, verde sem mudança).
- *Autorização:* a rota usa `requirePermission('entregar_epi')` real; PRODUCAO (fallback), COMPRAS e GESTOR → 403 (RN-362.01). Controle positivo:
  a rota **sem** o `requirePermission` (só `auth`) deixou a PRODUCAO devolver (201) e a RN-362.01 caiu nomeando-a; md5 de volta.
- *Material inativo depois da entrega:* o motor recusa a `ENTRADA_DEVOLUCAO` antes de qualquer perna (nada a compensar); a compensação passa no
  inativo (`compensacao: true`). Sem achado.
- *Auditoria depois do ato:* `registrarAuditoriaDoAto` não é fatal (medido) — a devolução gravada não vira 500.
- Nenhum achado reproduzido além dos dois de teste acima.

### Retro (4 números)

- Rodadas de correção até verde: **1** no servidor (2 asserções do próprio teste), **0** nas telas.
- Achados: **2** reais (o teste da altura que não sabia falhar, pelo controle positivo; o rótulo do verbo de auditoria, pela suíte inteira), **0** ruído.
- Paralelismo: **0** galhos em paralelo (execução de uma pessoa, pedido da etapa).
- Defeito que escapou: a preencher na etapa seguinte.

## Verificação final

Rodadas uma por vez, sem outro `test:api` em paralelo (só o servidor de desenvolvimento do André aberto, não subido por esta etapa):

- `npm run test:api`: **774/777** arquivos — as 3 falhas: `auditLabels` (o rótulo do verbo novo, corrigido em `1918b3eb`, **14/14** depois, rodado
  sozinho) e `propostaBilingueTemplate` e `propostaPdfExigeLogin`, que já existiam (Propostas). Com o rótulo, **775/777**.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- Jest inteiro (`--maxWorkers=2`): **322/322 suítes, 4011/4011 testes**.
- `CI=true npx react-scripts build`: *Compiled successfully*, sem aviso de lint (só o aviso de depreciação do Node).

## Próxima tarefa detalhada — Etapa 363: a devolução na lista Entregas e no relatório *EPI por colaborador* (D (362) 3)

**Por quê esta.** Os itens 1 a 3 da estimativa de 14/12 fecharam (360, 361, 362). O que a 362 nomeou como falta da feature 25 que não depende da
empresa: a devolução só aparece na ficha; quem procura pela lista **Entregas** ou tira o relatório **EPI por colaborador** (o que vai para a
auditoria da NR-6) não sabe que o EPI voltou. É uma fatia visível e pequena (estimar ~1h30 com a skill `estimativa-de-tarefas` antes do código). A
devolução **parcial** (**B1793**) fica para quando a empresa pedir. Antes de começar, meça na projeção da semana
(`docs/estimativas/2026-12/estimativa_2026-12-14_projecao-da-semana.md`) o que ainda está aberto — o item 12 (C570) já foi resolvido na Etapa 287.

**Contrato que ela consome (pronto, não reabrir):**
- `devolucoes_epi_almoxarifado` (append-only; `entrega_id` UNIQUE; `devolvido_em` ISO UTC; `numero` `DEVEPI-…`; `observacao`; `devolvido_por_nome`).
- `GET /epi/ficha/:colaborador_id` já devolve `devolvido_em` por entrega (LEFT JOIN `dv`); o descritor `fichaEpiPdf.devolucaoDaEntrega(e)` formata
  o dia de Brasília (*"Devolvido em: dd/mm/aaaa"*).

**O que muda:**
- `epiService.listarEntregas` (`GET /epi/entregas`): `COLUNAS_LISTA` é **compartilhada com a ficha** — acrescentar `devolvido_em` ali duplicaria a
  coluna da ficha (que já faz o LEFT JOIN). Caminho: o LEFT JOIN em `listarEntregas` e `dv.devolvido_em` só no SELECT dela. Mudança de contrato da
  lista: `CHAVES_LISTA` de `epiPontaAPonta` e `epiFichaConfirmacao` (as duas listas — a da ficha deriva dela: conferir que a ficha não ganha chave
  duplicada).
- Filtro opcional `situacao=COM_O_COLABORADOR|DEVOLVIDA` no `filtroDasEntregas` — **atenção:** o filtro é a fonte única da lista e do relatório
  (Etapa 181, I1); o `NOT EXISTS`/`EXISTS` tem de usar o alias `e` e a mesma condição de `epiTroca.AINDA_COM_O_COLABORADOR_SQL` (importar de lá,
  não reescrever).
- Relatório `epi-colaborador` (`reportService.relatorioEPIPorColaborador`, `reportRegistry`): coluna **Devolvido em** (dia de Brasília, vazio se
  não devolvida) — o teste `relatorioEpiPorColaborador.api.test.js` trava as 14 colunas (vão a 15).
- Tela `EpiAlmoxarifado` aba **Entregas**: coluna **Devolvido em** e o filtro de situação.
- Pontos de atenção: a planilha do relatório formata datas como as outras colunas (`criado_em` usa `strftime`); a lista é de `entregar_epi` — sem
  mudança de permissão.
