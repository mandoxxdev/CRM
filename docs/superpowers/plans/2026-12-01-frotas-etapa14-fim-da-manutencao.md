# Frota — Etapa 14: concluir a manutenção libera o veículo (plano)

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_frota-fim-da-manutencao.{txt,md}` (`4ae311f8`, 2h: 1h15 + 45min).
> Feature: 04 (Manutenções) — `specs/modulo-frotas/README.md`; toca a 16 (o Status do cadastro, Etapa 13) e a 13 (portal).

## Por que esta (Fase 0)

A Etapa 13 declarou no "não cobre": *"Concluir a manutenção não devolve o veículo a ativo — o gestor troca o Status à mão"*, e a próxima
tarefa detalhada 2 dela já desenhava o caminho reversível. Medido no código, o efeito é pior que um Status desatualizado: o portal recusa
a **saída** de veículo em `manutencao` (`portalService.js:269`, *"Veículo em manutenção. Fale com o gestor da frota."*). Concluída a
manutenção, o motorista fica travado até alguém lembrar de trocar o Status no cadastro; o cartão "Em manutenção" do painel conta errado.
É o escritório da frota que vê na tela, não depende de resposta de negócio (o caminho reversível está escrito desde a 13) e cabe em ~2 h.

Descartados:
- **D (293) 1** do almoxarifado (lote com saldo negativo na padrão bloqueada, 5/1500) — caso de borda, excluído pelo pedido.
- **Compras, linha 9** (nº de série e de controle obrigatórios) — espera a compradora dizer a tela.
- **B36 do Frota** (a pergunta do km menor nas telas do gestor) — o plano da 13 o lista em "depende do André".
- **Mais uma fatia da vírgula / da entrega** — tema fechado na 302; cadeia de polimento de valor menor.

## Fase 0 — medido (sobre `a253f850`)

- `createManutencao` (`server/services/frotas/frotasService.js:649`): com `status: 'em_andamento'` faz
  `UPDATE frotas_veiculos SET status = 'manutencao' WHERE id = ?` — **sem olhar o Status de agora**: veículo `vendido`/`inativo` vira
  `manutencao` (e, com esta etapa sem guarda, voltaria a `ativo` ao concluir — reativando um vendido).
- `updateManutencao` (`:678`): grava `veiculo_id`, `status` etc. com `?? current` e **não toca no veículo** em nenhum caso.
- `deleteManutencao` (`:708`): apaga e não toca no veículo. Rota `DELETE` chama `deleteFn(db, id)` (sem usuário).
- Status da manutenção: `agendada`, `em_andamento`, `concluida` (tela `frotasEntityConfigs.js:235`; planilha
  `exportacaoService.js:20` = Planejada / Em andamento / Concluída). Não há validação no servidor (texto livre).
- Tela (`frotasEntityConfigs.manutencoes`): lista sem coluna Status; select mostra `agendada`, `em andamento`, `concluida`;
  `FrotasEntityPage.handleSave/handleDelete` só mostram "Registro atualizado/criado/excluído".
- Etapa 13 (RN-F13.02..06): o cadastro aberto do veículo não regrava o Status não mexido; mexido sobre Status que mudou → 409. Esta etapa
  muda o Status por fora do cadastro — o mesmo caso da manutenção lançada no meio, já coberto.
- Cache do painel: 30 s (`DASHBOARD_CACHE_MS`), como hoje.

## Regras de negócio

Régua do Status do veículo: `COALESCE(NULLIF(TRIM(status), ''), 'ativo')` (a da Etapa 13). "Em andamento" = `status = 'em_andamento'`.

- **RN-F14.01 Concluir libera.** Um `PUT` que tira a manutenção de `em_andamento` (para qualquer outro status) devolve o veículo a
  `ativo` **se** ele está `manutencao` **e** não sobra outra manutenção `em_andamento` do mesmo veículo — tudo no mesmo comando
  (`UPDATE … WHERE id = ? AND TRIM(status) = 'manutencao' AND NOT EXISTS (…em_andamento do veículo…)`), depois de gravar a manutenção.
  Cenário: STA0001 ativo → manutenção em andamento → veículo `manutencao` → editar para Concluída → veículo `ativo`.
- **RN-F14.02 Outra em andamento segura.** Duas em andamento no mesmo veículo: concluir uma não libera; concluir a segunda libera.
- **RN-F14.03 O Status trocado à mão fica.** Se durante a manutenção o gestor trocou o Status (inativo, vendido ou já ativo), concluir
  não mexe no veículo. *Fase 2 (3):* a exceção é o `manutencao` posto à mão — o comando não distingue o da mão do lançado pelo sistema, e
  concluir a última em andamento o devolve a ativo (declarado em D).
- **RN-F14.04 Entrar pelo editar.** Um `PUT` que passa a manutenção para `em_andamento` (de Planejada ou Concluída) põe o veículo em
  `manutencao`, como o criar.
- **RN-F14.05 Só veículo ativo entra.** Criar ou editar para em andamento com veículo `inativo`/`vendido` (ou já `manutencao`) não muda o
  Status. Antes o criar punha `manutencao` em qualquer um (e esta etapa o devolveria a `ativo` ao concluir). A entrada vai no mesmo
  comando: `UPDATE … WHERE id = ? AND <régua> = 'ativo' AND EXISTS (SELECT 1 FROM frotas_manutencoes WHERE id = <esta> AND veiculo_id = ?
  AND status = 'em_andamento')`.
- **RN-F14.06 Excluir libera.** Excluir uma manutenção em andamento aplica a RN-F14.01 ao veículo dela.
- **RN-F14.07 Trocar de veículo.** Editar o veículo de uma manutenção em andamento: o antigo segue a RN-F14.01, o novo a RN-F14.04/05.
- **RN-F14.08 Sem transição, nada.** Editar uma manutenção sem tirar nem pôr em andamento (custo, descrição) não mexe no veículo — o
  gestor que liberou o veículo à mão com a manutenção ainda em andamento não o vê voltar a `manutencao` ao corrigir o custo.
- **RN-F14.09 A resposta diz o que mudou.** `POST`, `PUT` e `DELETE` de manutenção devolvem `veiculos_alterados: [{ id, placa, status }]`
  — só os veículos cujo Status **este pedido** mudou (pelo `changes` do comando); `[]` quando nada mudou. A tela mostra, depois do
  "Registro …", um aviso por veículo: *"O veículo STA0001 voltou para Ativo."* / *"O veículo STA0001 entrou em manutenção."*
- **RN-F14.10 Status na tela.** A lista de Manutenções ganha a coluna **Status** (Planejada, Em andamento, Concluída; valor fora da lista
  aparece como gravado); o select do formulário mostra os mesmos nomes (os valores gravados não mudam).
- **RN-F14.11 Não é autorização.** As permissões não mudam: Consulta continua 403 no `PUT`/`DELETE`; o Motorista edita só as que lançou
  (RN-F1.15). *Fase 5 (1) — esta RN dizia "o motorista pode liberar ao concluir a sua"; **estava errada**:* com ela, o motorista desfazia
  o `manutencao` posto à mão pelo gestor (criar em andamento + concluir) e saía pelo portal. **Só quem tem `gerenciar_veiculos`** (o
  gestor, o mesmo que altera o cadastro do veículo) libera; o motorista conclui a dele, a manutenção grava, e o veículo fica (listas vazias).
  Ele continua pondo em manutenção ao criar, como antes. O `DELETE` já exige `gerenciar_veiculos`.
- **RN-F14.13 (Fase 5, 2) O formulário velho não reabre.** O `PUT` grava só se o status e o veículo da manutenção ainda são os lidos
  (`WHERE id = ? AND status IS ? AND veiculo_id IS ?`); senão 409 `MANUTENCAO_MUDOU` *"O status desta manutenção mudou enquanto ela
  estava aberta. Feche, abra de novo e confira."* (excluída no meio: 404 *"Manutenção não encontrada"*). Sem isso, o formulário aberto
  antes (em andamento), gravado depois da conclusão, regravava em andamento com o veículo já liberado (3/10 na sonda).
- **Integração (T3).** Pela rota: gestor lança em andamento → saída do portal 409 *"Veículo em manutenção. Fale com o gestor da
  frota."* → gestor conclui (PUT com o formulário inteiro, como a tela) → `veiculos_alterados` = ativo → a saída do portal passa (201).
  E o cadastro aberto (RN-F13.02): o gestor abriu o veículo com `manutencao`, a manutenção é concluída, ele salva só a cor → fica `ativo`.

- **RN-F14.12 (Fase 2, 1) Diz por que não liberou.** Concluir ou excluir uma em andamento que **não** libera porque outra em andamento
  do mesmo veículo segura → a resposta traz `veiculos_mantidos: [{ id, placa }]` e a tela avisa *"O veículo STA0001 continua em
  manutenção: há outra manutenção em andamento dele."* (a coluna Status da lista mostra qual). Sem isso, uma em andamento esquecida
  (o gestor liberou à mão antes desta etapa) prendia o veículo sem explicação.

## Contratos

- Todas as respostas de sucesso levam `veiculos_alterados` e `veiculos_mantidos` (listas, vazias quando nada).
- `POST /api/frotas/manutencoes` → 201, a linha + as duas listas. Erros inalterados: 400 *"Veículo e descrição são obrigatórios"*,
  400 *"KM inválido"*. Sem transação: um 4xx sai antes de gravar a manutenção, então nunca mexe no veículo.
- `PUT /api/frotas/manutencoes/:id` → 200, a linha + `veiculos_alterados`. Erros inalterados (404 *"Manutenção não encontrada"*, 403 do
  escopo *"Você só pode alterar os seus próprios registros"*, 400 *"KM inválido"*).
- `DELETE /api/frotas/manutencoes/:id` → 200 `{ success: true, veiculos_alterados }` (inexistente: `{ success: true, veiculos_alterados:
  [] }`, como hoje 200).
- Mensagens da tela (literal): `O veículo ${placa} voltou para Ativo.` e `O veículo ${placa} entrou em manutenção.` (toast de
  informação); `O veículo ${placa} continua em manutenção: há outra manutenção em andamento dele.` (aviso). Nomes do Status: `Planejada`, `Em andamento`, `Concluída`.

## Tasks

- [x] **T1 (tronco) — servidor** — `75fc4862`; Fase 5 `c36ea96c`.: helper `entrarEmManutencao(db, manutencaoId, veiculoId)` e `liberarDaManutencao(db, veiculoId)` com
  o `changes`; create/update/delete usam pelas transições (RN-F14.01..09). Teste `server/tests/api/frotasFimDaManutencao.api.test.js`.
- [x] **T2 (galho, contrato acima) — tela** — `7f945514` (o 409 da RN-F14.13 sai pelo toast de erro genérico, sem código novo).: coluna Status, nomes no select, avisos de `veiculos_alterados` em salvar e excluir
  (`config.avisosDaResposta`). Teste `client/src/components/frotas/FrotasEtapa14.test.js`.
- [x] **T3 — integração** pela rota com o portal (no arquivo do servidor) — `75fc4862`.
- [ ] **T4 — Fase 5 + suítes + fechamento.**

## Fora desta etapa (declarar em D)

- O status da manutenção continua texto livre no servidor (valor fora da lista conta como "não em andamento").
- Duas edições da mesma manutenção com a janela aberta: *dizia "a segunda regrava o status que leu… a transição é calculada sobre o
  que a gravação encontrou" — **estava errado** (a transição usava a leitura de antes; Fase 5, 2).* Desde a RN-F14.13 a segunda recebe o
  409 quando o status ou o veículo mudou; os outros campos seguem "o último grava".
- O painel continua com o cache de 30 s.
- (Fase 2, 3) O `manutencao` posto à mão some ao concluir a última em andamento (RN-F14.03).
- (Fase 2, 5) O portal do motorista aberto antes da conclusão continua mostrando o veículo "(em manutenção — indisponível)" até voltar e
  abrir de novo; o servidor já aceita a saída.
- (Fase 2, 6) Reabrir (em andamento) uma manutenção com viagem em andamento põe o veículo em manutenção — como o criar já fazia; o retorno
  não confere o Status.
- (Fase 2, 2) `veiculo_id` em texto: a transição compara a linha **relida** do banco, onde a afinidade INTEGER já converteu `"5"` em 5 —
  a sabotagem S5 (comparar sem `Number`) não derruba nada porque o defeito é inalcançável; o `Number` fica como proteção, declarado.

## Fase 2 (revisor fresco, uma passada, por leitura — 2026-12-01)

1. **Alto — uma em andamento esquecida prende o veículo sem explicação** (o gestor liberava à mão antes desta etapa, deixando a
   manutenção em andamento). Tratado: RN-F14.12 (`veiculos_mantidos` + aviso), C31 e a consulta A9.
2. **Médio — `veiculo_id` em texto contaria como troca.** O código já comparava com `Number`; teste acrescentado. A sabotagem S5 (tirar o
   `Number`) **não derruba nada**: a transição compara a linha relida do banco (afinidade INTEGER) — defeito inalcançável, declarado.
3. **Médio — RN-F14.03 × 05 no `manutencao` posto à mão.** RN corrigida (o comando não distingue), D20.
4. **Baixo — contratos incompletos.** Mensagens de erro acrescentadas ao contrato.
5. **Baixo — portal aberto antes da conclusão.** D22. 6. **Baixo — reabrir com viagem em andamento.** Declarado em "Fora".

## Fase 5 (revisor fresco, adversarial, sondas executadas e apagadas — 2026-12-01)

1. **Alto, reproduzido — o motorista desfazia o `manutencao` posto à mão pelo gestor** (criar em andamento → nada muda → concluir →
   `ativo` → saída do portal 201). Corrigido em `c36ea96c`: só `gerenciar_veiculos` libera (RN-F14.11 reescrita; a versão anterior
   estava errada). Sabotagem F1 (`podeLiberar = true`) derruba os dois cenários do motorista.
2. **Médio, reproduzido (3/10) — corrida do formulário velho**: a conclusão libera e o formulário aberto antes regrava em andamento →
   manutenção em andamento com veículo ativo. Corrigido em `c36ea96c`: `UPDATE` condicional ao status e ao veículo lidos → 409
   `MANUTENCAO_MUDOU` (RN-F14.13), 404 se excluída. Provado com gancho entre a leitura e a gravação; sabotagem F2 (condição sempre
   verdadeira) derruba só o cenário da corrida; F3 (tirar o 404) derruba o da exclusão.
3. Não reproduzidos (6): duas conclusões/exclusões concorrentes de duas em andamento (sempre consistente); cadastro aberto (coberto pela
   T3); `veiculo_id` em texto (inalcançável); status livre (D21); toasts da tela.

## Divergências do plano

- RN-F14.11 estava errada (Fase 5, 1) — reescrita, dito na própria RN.
- A frase de "Fora" sobre a transição "calculada sobre o que a gravação encontrou" estava errada (Fase 5, 2) — corrigida, dito no lugar.
- RN-F14.12 e RN-F14.13 nasceram nas revisões (Fase 2 e Fase 5).
- A tela foi escrita antes do teste (não TDD estrito); o controle positivo (11 sabotagens, todas vermelhas) é a prova.
- O primeiro script `perl` do servidor usou `s{}{}` com chaves no texto e aplicou 2 de 4 trocas; o arquivo não tinha outra edição
  pendente e foi restaurado de `HEAD` antes de editar com o Edit.

## Próxima tarefa detalhada

O módulo continua **pronto para uso** (B72). Por ordem:

1. **Antes de apresentar (sem código):** rodar a A9 em produção; clicar os roteiros das Etapas 11 a 14 do guia (`docs/frotas/README.md`)
   num navegador com o servidor atual (conferir a hora de início do `npm run dev`).
2. **Pequena, opcional (D21):** validar o status da manutenção no servidor (`agendada`, `em_andamento`, `concluida`; outro → 400
   *"Status inválido"*), no `createManutencao` e no `updateManutencao` (`server/services/frotas/frotasService.js`), como a RN-F13.07 fez no
   veículo — só o status que **seria gravado** (um antigo fora da lista continua editável sem trocar). Atenção: o `UPDATE` condicional da
   RN-F14.13 compara o status lido; não mexer nele.
3. **Pequena, opcional (D22):** o portal recarregar a lista de veículos ao abrir a Saída (`FrotasPortalMotorista.js`, o seletor que
   mostra "(em manutenção — indisponível)").
4. **Depende do André:** os 4 veículos; a seção 3 do formulário; o consumo da máquina (D12); a tela "Novo Checklist" (C5); a pergunta do
   km menor nas telas do gestor (B36).

## Verificação (rodada depois de `c36ea96c`, o último commit de código, cada suíte sozinha — 2026-12-01)

- `npm run test:api` (com `NODE_OPTIONS=--max-old-space-size=4096`): **717/721 arquivos OK** — as 4 que falham são as aceitas, de outra
  frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`, `propostaModeloPortao`; conferido no log que
  são exatamente essas).
- `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**.
- Tela: **287 suítes, 3626/3626**; `build` com `CI=true` **"Compiled successfully."**.
- Etapa: servidor `frotasFimDaManutencao` **19/19** e os 33 arquivos de Frota do servidor com 0 falha; tela `FrotasEtapa14` **7/7** (as
  24 suítes de Frota da tela verdes). Controle positivo: servidor 9 + 1 (S2 refeita) + 3 (Fase 5) sabotagens — todas vermelhas no cenário
  que as nomeiam, menos a S5 (inalcançável, declarada); tela 11, todas vermelhas.

## Retro (4 números)

- Rodadas de correção até verde: 1 (a da Fase 5).
- Achados: Fase 2 — 6 (1 alto tratado com RN nova, 1 já coberto, 4 declarados), 0 ruído; Fase 5 — 2 reais reproduzidos e corrigidos,
  6 não reproduzidos.
- Paralelismo: 0 galhos em paralelo (um executor; os dois revisores rodaram enquanto o executor escrevia testes/documentação).
- Defeito que escapou: — (preencher na próxima). Da Etapa 13: nenhum conhecido.
