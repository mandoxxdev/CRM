# Etapa 333 (Compras/Almoxarifado) — a requisição do departamento usa a reserva do departamento + ajuste da separação (RN-PC.18, 2ª parte)

> Origem: "próxima tarefa detalhada" do plano da Etapa 332 (`2026-12-12-compras-etapa332-recebimento-do-item-dividido.md`). Estimativa: item 5
> de `docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md` (já feita). Spec: RN-PC.18 de
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md` ("Respostas de 12/12/2026"; decisão do André: *"o Almoxarifado pode ajustar a
> separação na mão"*). **Mexe no motor (aprovação e reserva) — tronco, sob a trava por material.**

## Medido na Fase 0 (12/12/2026)

- **Aprovação:** as três portas (`/aprovar`, `/aprovar-valor`, automática) chamam `requisitionService.prepararPosAprovacao` →
  `reservarItensAprovacao` dentro de `comTravaDaRequisicao` (trava por material de todos os itens; `materiaisForaDaSecao` confere). A
  conversão da OS (`converterReservasDaOs`, Etapa 171) libera a reserva da OS (`reservaDaOs.reservasDaOsParaRequisicao`, chamada pelo
  objeto do módulo — `recebimentoPedidoOs` a substitui) e a reserva da requisição nasce com o liberado; `devolverExcessoDaConversao`,
  `recriarConvertidas` e `desfazerReservas` (pelo `os_convertida` de cada reserva) devolvem o que não foi usado. O abono do lote impedido
  (Etapa 205, P5) usa `osTotal` (o total das reservas da OS do material). `requisitionService` não lê `departamento` hoje.
- **Requisição do departamento:** `requisicoes_almoxarifado.departamento` (texto; `requisitionCreateService` grava
  `departamento || setor`). A chegada da 332 casa pelo `chaveDoSetor` (sem caixa/acento/espaços; função local de
  `reservaChegadaService`, não exportada).
- **Reserva do departamento:** `reservaDoSetor.PREDICADO_RESERVA_DO_SETOR_SQL`; `recriarReservaDoSetor` existe (estorno).
- **Reservas na rota:** `routes/almoxarifado/extended.js` — `GET /reservas`, `POST /reservas`, `POST /reservas/:id/liberar` (`reservar`;
  **não redistribui**, D2 da 76), `PUT /reservas/:id/transferir` (`reservar_outra_os` = ADMINISTRADOR, GESTOR — **o ALMOXARIFE não tem**;
  recusa a do departamento desde a 332).
- **A parte de cada item por destino** (`recebimento_itens_destinos_almoxarifado`, 332 Fase 5): lida pelo estorno (`liberarReservaDaOsParaEstorno`
  — cota por chave `s:<setor>`/`o:<os_id>`, só solta reserva de destino do item até a parte) e pela chegada seguinte da mesma linha (o que
  já foi dado por `destino_id`). **Consequência para o ajuste:** a reserva que muda de destino sem a parte acompanhar fica fora da cota do
  estorno (o estorno não a solta e é recusado por "reservas manuais") e a nota seguinte não repõe o destino que cedeu.
- **Pendências da 332 lidas:** saída avulsa citando a reserva do departamento a consome (como a da OS) — comportamento coerente com a da
  OS, **fica**; alerta "Reserva parada" (`alertRegistry` `RESERVA_PARADA`) vale para ela depois de 30 dias e o corpo não diz de quem é —
  **barato: entra** (linha *Departamento*).

## Regras de negócio

### (a) A requisição do departamento consome a reserva do departamento

- **RN-333.01 (conversão):** na aprovação (as três portas), a requisição cujo `departamento` casa (pelo `chaveDoSetor`) com o `setor_destino`
  de reservas do departamento do material (`ATIVA`, `MANUAL`, `setor_destino` não nulo, `recebimento_id` não nulo), mais antigas
  primeiro, libera delas até a falta do item e reserva para si — no molde da OS. Movimentação da liberação: *"Reserva do departamento
  ⟨nome⟩ convertida na requisição ⟨número⟩"*; motivo na reserva: *"Convertida na reserva da requisição ⟨número⟩"*.
- **RN-333.02 (só o dono):** requisição sem departamento, ou de outro departamento, não toca a reserva do departamento (a fila geral e a
  aprovação continuam vendo só o livre, como hoje).
- **RN-333.03 (OS e departamento):** requisição com OS **e** departamento converte primeiro a reserva da OS, depois a do departamento (a
  mesma ordem da chegada).
- **RN-333.04 (devolução):** o convertido que não virou reserva da requisição (aprovação que perde o `UPDATE`, reserva que falha, excesso
  de arredondamento, desfazer) volta como **reserva do departamento** (`recriarReservaDoSetor`: mesmo nome, mesma nota, sem prazo).
  `reservas[i].setor_convertida` (aditivo, ao lado de `os_convertida`).
- **RN-333.05 (departamento desativado):** a requisição já criada de um departamento desativado depois converte mesmo assim (o nome
  gravado manda; a desativação só impede requisição nova).
- **RN-333.06 (lote impedido):** o abono da Etapa 205 (P5) conta as reservas **próprias** (OS + departamento): a reserva do departamento
  sobre lote bloqueado não deixa a requisição do departamento esperando com peças boas na prateleira.
- **RN-333.07 (trava):** a conversão roda dentro da seção da aprovação (`comTravaDaRequisicao`); nenhuma trava nova.
- **RN-333.08 (dono):** material de cliente não tem reserva do departamento (332); a conversão confere `donoDeixaConverter` como a da OS.

### (b) O Almoxarifado ajusta a separação (passa reserva de um destino a outro do mesmo item)

- **RN-333.10 (quem):** ação nova `ajustar_separacao` = **ADMINISTRADOR, ALMOXARIFE** (o gesto é do almoxarife, como `separar_emitir`;
  descartado `reservar_outra_os`, que deixa o almoxarife de fora e incluiria o GESTOR). Os outros perfis: 403 do `requirePermission`.
- **RN-333.11 (qual reserva):** só a reserva **da chegada** para OS ou departamento: `origem = 'MANUAL'`, `recebimento_id` não nulo e
  (`os_id` ou `setor_destino`) — e `ATIVA`.
- **RN-333.12 (para onde):** o **estoque** ou uma OS/departamento da **divisão do item** do pedido de que a reserva veio: os destinos `os`
  e `setor` das linhas do pedido (`itens_pedido_compra_destinos`) dos itens da nota (`recebimentos_material_itens_almoxarifado`, mesma
  nota e material) cuja parte gravada (`recebimento_itens_destinos_almoxarifado`) contém a chave da origem. Fora disso: recusado. A reserva
  da OS do cabeçalho de um item sem divisão só vai para o estoque (para outra OS existe *Transferir*).
- **RN-333.13 (efeito):** sob `naTravaDoMaterial(material)`: (1) libera `quantidade` da origem (parcial ou total; motivo *"Ajuste da
  separação: ⟨quantidade⟩ para ⟨destino⟩ — ⟨motivo⟩"*); (2) destino OS → reserva da OS nova (MANUAL, `os_id`, `os_referencia` = número,
  **mesmo `recebimento_id`**, sem prazo, observação *"Compra para a OS ⟨n⟩ — ajuste da separação (reserva ⟨id⟩): ⟨motivo⟩"*); destino
  departamento → reserva do departamento nova (idem, `setor_destino`); destino estoque → nada (o saldo fica livre). Físico não muda;
  reservado do material só cai no destino estoque.
- **RN-333.14 (a parte acompanha):** destino OS/departamento grava na parte do item duas linhas (−q na chave da origem, +q na do destino,
  com o `destino_id` da linha do pedido) — o estorno da nota solta a reserva nova (cota do destino) e a nota seguinte da mesma linha
  repõe o destino que cedeu (o pedido continua mandando). `partesDaDivisao` soma as linhas por chave (a retomada não lê o −q como parte
  nova). Destino estoque **não** grava (igual a *Liberar*: o liberado não é reposto).
- **RN-333.15 (estoque não distribui):** o ajuste para o estoque não entrega à fila (como *Liberar*, D2 da Etapa 76).
- **RN-333.16 (falha no meio):** a reserva do destino falhou depois de liberar a origem → a origem é recriada (`recriarReservaDaOs` /
  `recriarReservaDoSetor`) dentro da seção e o erro sobe; a OS do destino que encerrar entre a conferência e a criação → a reserva nova
  é solta (`soltarSeOsFechou`), a origem recriada e 400 com a literal da OS encerrada.
- **RN-333.17 (registro):** auditoria `entidade 'reserva'`, `entidade_id` = origem, ação `AJUSTE_DESTINO`, `dados_anteriores` {destino,
  saldo}, `dados_novos` {destino, quantidade, reserva_nova_id}, `justificativa` = motivo (`registrarAuditoriaDoAto`: a falha da
  auditoria não desfaz o ajuste).
- **RN-333.18 (corrida):** o ajuste e a aprovação do mesmo material se serializam pela trava — a aprovação não pega o que o ajuste soltou
  da origem antes de criar o destino.
- **RN-333.19 (tela):** em Almoxarifado → Reservas, botão **Ajustar** (ícone ⇄) na linha da reserva da chegada para OS/departamento
  (ATIVA); janela com o saldo, *Passar para* (lista da rota de destinos), quantidade (padrão = saldo) e motivo; a recusa do servidor
  aparece literal. Sem o perfil: barra antes (`bloquearSeNaoPode('ajustar_separacao')`).
- **RN-333.21 (a fila do destino primeiro — Fase 2, A2):** no destino OS ou departamento, as requisições **desse destino** que já
  esperavam (aprovadas, sem tudo reservado) levam primeiro, pelo miolo da chegada (`distribuirSemLock` com o filtro da OS/do departamento,
  teto = o que pode sair, marca da nota); só o resto vira a reserva do destino. O recálculo do status delas roda depois de soltar a trava
  (`novaPendencia`/`concluirPendencia`). Sem isto a requisição aprovada antes do ajuste nunca recebia (nenhuma porta reserva de novo uma
  requisição aprovada). Resposta: `fila: [{ requisicao_id, reserva_id, quantidade }]`.
- **RN-333.22 (Transferir — Fase 2, A6):** a reserva da OS cuja OS está na parte gravada de um item da nota (veio da divisão) não se
  transfere: 400 *"A reserva ⟨id⟩ é da OS ⟨n⟩ pela divisão do pedido de compra — use Ajustar para passá-la a outro destino do item."*
- **RN-333.20 (alerta):** o alerta *Reserva parada* da reserva do departamento ganha a linha *"Departamento: ⟨nome⟩"* (as outras ficam
  byte a byte).

## Contratos congelados

### `GET /api/almoxarifado/reservas/:id/destinos-do-ajuste` (auth; leitura, sem perfil)
200: `{ reserva_id, material_id, saldo, origem: { tipo: 'os'|'setor', os_id, numero_os, setor }, destinos: [ { tipo: 'os', os_id,
numero_os, disponivel: bool, motivo? }, { tipo: 'setor', setor, disponivel: bool, motivo? }, { tipo: 'estoque', disponivel: true } ] }`
— sem a origem; `disponivel: false` com `motivo` = a literal da recusa (OS encerrada, departamento desativado). Erros: 404 *"Reserva não
encontrada"*; 400 com as literais (1) e (2) abaixo.

### `POST /api/almoxarifado/reservas/:id/ajustar-destino` (auth, `requirePermission('ajustar_separacao')`)
Corpo: `{ quantidade: number, para: { tipo: 'os'|'setor'|'estoque', os_id?, setor? }, motivo: string }`.
200: `{ success: true, reserva_origem: { id, saldo, status }, reserva_nova: { id, quantidade, tipo, os_id?, numero_os?, setor_destino? } |
null, quantidade, para }`.
Recusas (nesta ordem; literais):
- 404 *"Reserva não encontrada"*
- (1) 400 *"A reserva ⟨id⟩ não veio de uma nota de compra para uma OS ou departamento — use Transferir ou Liberar."*
- (2) 400 *"A reserva ⟨id⟩ não está mais ativa (⟨status⟩) — atualize a lista."* (consumida, liberada, convertida, expirada)
- (3) 400 *"Informe o motivo do ajuste."*
- (4) 400 *"Informe a quantidade a passar (maior que zero)."*
- (5) 400 *"A quantidade (⟨q⟩) é maior que a reservada nesta reserva (⟨saldo⟩)."* (números pt-BR)
- (6) 400 *"A reserva ⟨id⟩ já é ⟨da OS n | do departamento X⟩ — escolha outro destino."*
- (7) 400 *"O destino escolhido não é um dos destinos deste item no pedido de compra — escolha uma OS ou um departamento da divisão, ou o
  estoque."* (tipo inválido, OS/departamento fora da divisão)
- (8) 400 *"A OS ⟨n⟩ está encerrada (⟨status⟩) — não recebe mais reserva."*
- (9) 400 *"O departamento ⟨nome⟩ está desativado — não recebe mais reserva."*
- (10) 400 *"O material ⟨código⟩ é de cliente — não pode ficar reservado para um departamento."*; para OS, a literal de
  `problemasDoDonoComOs` (juntas por "; ").
- (11) 400 *"O livre do material ⟨código⟩ está negativo (⟨livre⟩): há mais material separado para requisições do que livre — entregue ou
  devolva o separado antes de ajustar."* (Fase 2, A1: conferido sob a trava ANTES de soltar a origem; com o livre de caixa ≥ 0 o destino
  sempre cabe, porque ninguém baixa o livre sem a trava.)
- (12) 400 *"Só ⟨x⟩ desta reserva veio de itens que têm ⟨a OS n | o departamento X⟩ na divisão do pedido — passe no máximo ⟨x⟩."* (Fase 2,
  A3: teto = a soma da parte da origem nos itens cuja linha tem o destino.)
- A origem solta por outra porta no meio (A7): a recusa do motor vira (2) ou (5), relidas.
- Erro de banco ao criar o destino: a origem é recriada com o que não foi à fila e o erro sobe (RN-333.16).
As conferências (2), (5), (8), (9), (10) são feitas **dentro** da seção da trava (relidas); (1), (3), (4), (6), (7) podem vir antes.

## Revisão da Fase 2 (agente fresco, 12/12/2026) — achados e o que mudou no plano

- **A1 (trava, real):** com o livre de caixa negativo a reserva do destino falhava e a recriação da origem também (nunca lança) — a origem
  sumia. **Feito:** literal (11), conferida antes de soltar.
- **A2 (trava, real):** a requisição do destino já aprovada nunca recebia o que o ajuste mandou. **Feito:** RN-333.21 (a fila do destino
  primeiro). Descartado: só reservar para o destino e esperar a próxima aprovação (não há próxima).
- **A3 (trava, real):** o −q/+q sem dizer em que item nem teto. **Feito:** teto (12), repartido item a item pela cota, o +q no mesmo item e
  na linha dele, a linha −q com o `destino_id` da origem.
- **A4 (importante, real, igual à OS desde a 171):** a reserva da requisição que converteu não leva a marca da nota; o estorno da nota
  depois da conversão é recusado se o disponível não cobre. **Não feito — registrado** (B1710; o mesmo limite da OS). A T4 estorna antes da
  conversão.
- **A5 (importante, já pendência da 332):** liberar o lote não converte a reserva do departamento/OS de destino. **Registrado.**
- **A6 (importante, real):** Transferir a reserva da OS da divisão deixava a parte gravada com a OS antiga. **Feito:** RN-333.22.
- **A7 (importante):** a origem solta sem a trava no meio → a frase do motor. **Feito:** relê e responde (2)/(5).
- **Menores:** o setor gravado é o da linha da divisão (feito); cancelar a requisição depois da conversão devolve ao livre (como a OS —
  registrado); o desfazer do `/aprovar-valor` no `catch` fora da trava (já era assim — registrado).
- **Galhos:** T1 → T2 → T4 em ordem (mesmos arquivos); só T3 e T5 independem. Tudo feito em sequência nesta sessão.

## Tasks (sort topológico)

- [ ] **T1 (tronco)** — (a) conversão na aprovação. `reservaDoSetor`: `chaveDoSetor` (movida de `reservaChegadaService`, que passa a usar a
  daqui), `reservasDoSetorParaRequisicao(db, materialId, departamento)`. `requisitionService`: lista própria = OS (se da OS) + departamento
  (se tem departamento); `converterReservasProprias` (pelos dois; `converterReservasDaOs` vira o caso só-OS); `recriarPedaco` despacha por
  `setor_destino`; `setor_convertida` no retorno; abono com o total próprio. Teste novo `reservaDoSetorNaAprovacao.api.test.js`
  (RN-333.01 a .08; pela rota `/aprovar`, pela automática e pelo serviço `desfazerReservas`).
- [ ] **T2 (tronco)** — (b) ajuste. `permissions.js` (`ajustar_separacao`); `services/almoxarifado/ajusteDaSeparacao.js`
  (`destinosDoAjuste`, `ajustarDestino`, gancho `module.exports.depoisDeLiberarAOrigem` para o teste de corrida); `partesDaDivisao` soma
  por chave; rotas em `extended.js`; `permissaoErro.js` do client (rótulo da ação). Teste novo `ajusteDaSeparacao.api.test.js` (RN-333.10 a
  .18, cada literal; corrida com gancho no molde do CLAUDE.md — o gesto concorrente disparado do contexto do teste).
- [ ] **T3 (galho, depois da T2)** — tela `ReservasAlmoxarifado.js` (botão Ajustar + janela) + testes no `ReservasAlmoxarifado.test.js`.
- [ ] **T4 (integração, no arquivo da T2)** — pedido dividido OS 6 / Pintura 4 → nota de 10 → ajuste 2 Pintura→OS → requisição da Pintura
  (3) aprovada converte 2 e espera 1 → nota 2 da mesma linha repõe a Pintura → estorno da nota 1 solta o que é dela (inclusive a reserva
  nova da OS) — pela rota de ponta a ponta.
- [ ] **T5** — alerta *Reserva parada* com a linha *Departamento* (RN-333.20) + teste.
- [ ] **T6** — controles positivos (cópia + md5), revisão adversarial (Fase 5, agente fresco), fechamento.

## Pontos de atenção

- `jaDaNotaPorDestino` (retomada) conta a reserva nova do ajuste pela movimentação RESERVA dela, e a origem pela RESERVA original — com a
  parte somada por chave (RN-333.14) a retomada depois de um ajuste não reserva de novo (limite: a retomada só existe chamando o serviço).
- A conversão para requisição de OS e departamento: o abono 205 com reservas próprias só muda a conta quando há departamento.
