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
  não mexe no veículo.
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
  (RN-F1.15) e, como já podia pôr o veículo em manutenção ao criar, pode liberar ao concluir a sua.
- **Integração (T3).** Pela rota: gestor lança em andamento → saída do portal 409 *"Veículo em manutenção. Fale com o gestor da
  frota."* → gestor conclui (PUT com o formulário inteiro, como a tela) → `veiculos_alterados` = ativo → a saída do portal passa (201).
  E o cadastro aberto (RN-F13.02): o gestor abriu o veículo com `manutencao`, a manutenção é concluída, ele salva só a cor → fica `ativo`.

## Contratos

- `POST /api/frotas/manutencoes` → 201, a linha + `veiculos_alterados`.
- `PUT /api/frotas/manutencoes/:id` → 200, a linha + `veiculos_alterados`. Erros inalterados (404 *"Manutenção não encontrada"*, 403 do
  escopo, 400 *"KM inválido"*).
- `DELETE /api/frotas/manutencoes/:id` → 200 `{ success: true, veiculos_alterados }` (inexistente: `{ success: true, veiculos_alterados:
  [] }`, como hoje 200).
- Mensagens da tela (literal): `O veículo ${placa} voltou para Ativo.` e `O veículo ${placa} entrou em manutenção.` (toast de
  informação). Nomes do Status: `Planejada`, `Em andamento`, `Concluída`.

## Tasks

- [ ] **T1 (tronco) — servidor**: helper `entrarEmManutencao(db, manutencaoId, veiculoId)` e `liberarDaManutencao(db, veiculoId)` com
  o `changes`; create/update/delete usam pelas transições (RN-F14.01..09). Teste `server/tests/api/frotasFimDaManutencao.api.test.js`.
- [ ] **T2 (galho, contrato acima) — tela**: coluna Status, nomes no select, avisos de `veiculos_alterados` em salvar e excluir
  (`config.avisosDaResposta`). Teste `client/src/components/frotas/FrotasEtapa14.test.js`.
- [ ] **T3 — integração** pela rota com o portal (no arquivo do servidor).
- [ ] **T4 — Fase 5 + suítes + fechamento.**

## Fora desta etapa (declarar em D)

- O status da manutenção continua texto livre no servidor (valor fora da lista conta como "não em andamento").
- Duas edições da mesma manutenção com a janela aberta: a segunda regrava o status que leu (o formulário inteiro) — a perda de
  atualização genérica da tela; a transição é calculada sobre o que a gravação encontrou.
- O painel continua com o cache de 30 s.
