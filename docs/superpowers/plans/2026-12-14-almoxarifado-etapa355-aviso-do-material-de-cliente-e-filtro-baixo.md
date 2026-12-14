# Almoxarifado — Etapa 355: o aviso da nota de material de cliente que não reservou para a OS (C430) e o filtro "Baixo" em Materiais (C398)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 354 e a estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_os-de-lista-aviso-cliente-filtro-baixo.md`
> (`ebebe8bd`, itens 2 e 3, 45 min + 45 min). Avisos **C430** (Etapa 176) e **C398** (Etapa 160, *"régua do P.O."*, respondida na projeção da semana:
> *"regra do selo (até 1,5 × o mínimo)"*). Features 22 (a fatia OS da entrada, Etapa 176) e 01 (a lista de Materiais). Letra B: **B1765** a **B1768**.

## Medição (Fase 0, 14/12/2026)

**(a) C430.** A nota **de pedido** com OS cujo material é de **outro cliente** (ou a OS sem cliente) entra livre e a reserva da OS não nasce
(B1153/B1154): quem decide é `reservaDaOs.reservarParaOsSobTrava` — sob a trava, `ownerRules.problemasDoDonoComOs` devolve as frases (*"Material ⟨código⟩
pertence ao cliente ⟨A⟩, mas a OS ⟨n⟩ é do cliente ⟨B⟩"* / *"… mas a OS ⟨n⟩ não tem cliente"*) e a função só faz `console.warn` e devolve `null`. Quem
chama: `reservaChegadaService.distribuirParaOs` (o caminho da nota — `reservarChegadaParaQuemEspera` —, da divisão por destino da 332 e da liberação da
inspeção/NC). Na nota: `receiptService.concluirProcessamentoNotaSobTrava` (o `POST /recebimentos/:id/processar` e o `workflow` com `acao: 'processar'`)
e `concluirAprovacaoDiretaSobTrava` (o `POST /recebimentos/:id/aprovar` direto) chamam `reservarChegadaSemFalhar`, que **descarta** o resultado. A
resposta hoje: `{ success, status, contas_pagar_id, avisos_validade? }` (a 194 já pôs avisos opcionais). A tela (`RecebimentosAlmoxarifado.processarNota`)
já mostra `avisos_validade` em `toast.warn(…, { autoClose: false })`.

**(b) C398.** O selo da linha é `getStatus(m)` em `client/src/components/almoxarifado/TabelaMateriais.js` (Inativo → Zerado (= 0) → Crítico (mínimo
> 0 e atual ≤ mínimo) → Baixo (mínimo > 0 e atual ≤ 1,5 × mínimo) → OK). O filtro **Status** (`FiltrosMateriais`, opções *OK*, *Crítico*, *Zerado*,
*Inativos*) manda `?status=` ao servidor (`routes/almoxarifado.js` `listarMateriais`), que filtra por **outra** régua em SQL: *OK* = atual > mínimo
(pega os *Baixo* — a C398), *Crítico* = atual ≤ mínimo e mínimo > 0 (pega o zerado com mínimo, que o selo chama *Zerado*). A lista é a mesma nas
duas telas (**Almoxarifado → Materiais** e **Compras → Materiais**; `MateriaisAlmoxarifado` monta os parâmetros à mão, `MateriaisCompras` por
`paramsDaBusca`), sem paginação.

## Decisões (letra B)

- **B1765 — (a) a resposta da nota ganha `avisos_reserva_os`, e a tela mostra cada um como o aviso de validade.** Só quando há (sem, a resposta é a
  de hoje). Frase: *"⟨frase do dono⟩ — o material entrou livre, sem reserva para a OS ⟨número⟩."* **Descartado:** gravar o aviso no recebimento
  (coluna nova; o aviso é do momento) e uma notificação (o almoxarife está na tela).
- **B1766 — (a) só a nota.** A liberação da inspeção e da não conformidade (a OS que trocou de cliente antes da decisão, B1154) continua só no log
  — D (355) 1. **Descartado:** levar às duas rotas agora (outras respostas e outras telas; o caso é raro).
- **B1767 — (b) o filtro é feito na tela, pela mesma função do selo.** *OK*, *Baixo*, *Crítico* e *Zerado* filtram a lista pelo `getStatus` da
  linha; só *Inativos* continua indo ao servidor (os inativos não vêm sem ele). Com isso *OK* deixa de mostrar o *Baixo* e *Crítico* deixa de
  mostrar o zerado com mínimo — o filtro mostra exatamente o selo. **Descartado:** uma segunda régua em SQL no servidor (duas funções divergiriam
  de novo — é a C398).
- **B1768 — (b) o `?status=` do servidor não muda** (`ok`/`critico`/`zerado` com a régua antiga, para quem chama pela integração) — D (355) 2.

## Regras (RN-355.xx)

- **RN-355.01** — `POST /recebimentos/:id/processar` (e `workflow` `processar`, e `aprovar` direto) de nota de pedido com OS aberta cujo material é de
  outro cliente que o da OS (ou a OS sem cliente): 200, o material entra livre (como hoje) e a resposta traz `avisos_reserva_os: ["Material ⟨código⟩
  pertence ao cliente ⟨A⟩, mas a OS ⟨n⟩ é do cliente ⟨B⟩ — o material entrou livre, sem reserva para a OS ⟨n⟩."]`.
- **RN-355.02** — sem problema de dono (material próprio, ou do mesmo cliente) → sem a chave (a resposta de hoje).
- **RN-355.03** — tela: cada aviso em `toast.warn(…, { autoClose: false })`, junto do *"Nota processada…"*.
- **RN-355.04** — filtro *Status* ganha *Baixo* (entre *OK* e *Crítico*); *OK*/*Baixo*/*Crítico*/*Zerado* = as linhas cujo selo é esse
  (`getStatus(m).situacao`); *Inativos* = o servidor (`status=inativo`).
- **RN-355.05** — a tela não manda `status` ao servidor para *OK*/*Baixo*/*Crítico*/*Zerado*; manda `status=inativo` para *Inativos*. Nas duas telas.

## Contrato (congelado)

- `POST /api/almoxarifado/recebimentos/:id/processar`, `POST …/:id/workflow` (`acao: 'processar'`) e `POST …/:id/aprovar` — + `avisos_reserva_os:
  string[]` **só quando há**. Nenhuma recusa nova.
- `GET /api/almoxarifado/materiais` e `GET /api/compras/materiais/cadastro` — sem mudança.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** (`7787892e`) — servidor (a): `avisoReservaOsMaterialCliente.api.test.js` (vermelho), o aviso. Controle positivo.
- [x] **T2** (`7787892e`) — tela (a): o `toast.warn` em `RecebimentosAlmoxarifado`. Controle positivo.
- [x] **T3** (`742f1356`) — tela (b): `MateriaisFiltroBaixo.test.js` (vermelho), `getStatus().situacao`, `filtrarPorStatus`, `paramStatusDoServidor` nas duas telas.
  Controle positivo.
- [x] **T4** (vizinhos e verificação final abaixo; fechamento neste commit) — vizinhos, verificação final das duas etapas (uma suíte por vez) e fechamento.

## Execução

**Commits:** `7787892e` (o aviso, servidor e tela), `742f1356` (o filtro, as duas telas) e o fechamento (documentos). Push feito.

**T1 (servidor, a).** `reservarParaOsSobTrava` ganhou o coletor opcional `avisos` (a frase do dono + *"— o material entrou livre, sem reserva para a
OS ⟨n⟩."*); `distribuirParaOs` passa um array e acumula em `acc.resultado.avisos_reserva_os`; `reservarChegadaSemFalhar` devolve a lista (antes
descartava o resultado; a costura da 74 pode devolver `undefined` → `[]`); `concluirProcessamentoNotaSobTrava` e `concluirAprovacaoDiretaSobTrava`
põem a chave só quando há. `avisoReservaOsMaterialCliente.api.test.js`: vermelho 3/5 antes do código; verde **6/6** (o 6º, o ramo **direto** do
`/aprovar`, entrou na revisão — o recebimento como criado, com `nota_fiscal`, porque o ramo direto exige o documento do material de cliente).
Controle positivo, cada um vermelho no cenário certo, md5 restaurado: a lista não devolvida (4 caem), o coletor desligado (4), o coletor não
passado em `distribuirParaOs` (4), a chave sempre presente (os 2 de RN-355.02), o ramo direto sem a chave (só ele). A primeira tentativa desta
última sabotagem jogou o `};` para dentro do comentário e o arquivo nem carregou (nenhuma linha impressa) — refeita.

**T2 (tela, a).** `RecebimentosAlmoxarifado.processarNota` mostra cada `avisos_reserva_os` em `toast.warn(…, { autoClose: false })`, depois do
sucesso. Cenário (v) em `RecebimentosValidadeLote.test.js` (o harness do modal já estava ali): vermelho antes da linha, verde depois.

**T3 (tela, b).** `getStatus` devolve `situacao`; `filtrarPorStatus` e `statusParaOServidor` em `TabelaMateriais`; a opção **Baixo**;
`paramsDaBusca` (Compras) e os parâmetros de `MateriaisAlmoxarifado` mandam só `status=inativo`; as duas telas filtram a lista pela
`situacao`. `MateriaisFiltroBaixo.test.js` (4): vermelho 4/4, verde 4/4; `MateriaisCompras.test.js`: a lista congelada de opções ganhou *Baixo*
e um cenário do filtro. Controle positivo: o filtro que não filtra (3 caem), sem a opção (6), o status mandado ao servidor (3), a tela do
Almoxarifado sem `filtrarPorStatus` (1), o Baixo até 2× (1) — md5 restaurado.

**T4 (vizinhos).** Servidor: 147 suítes que passam pelo recebimento, pela reserva da chegada ou pela reserva da OS — verdes (os testes que
congelam `{ success: true }` no ramo direto continuam verdes: a chave só aparece com aviso). Tela: 41 suítes de Materiais, Recebimentos e Compras
— 594/596 na primeira rodada: os dois cenários do *Plano de inspeção* de `MateriaisAlmoxarifado.test.js` caíram e **não** se repetiram (sozinho
29/29; o grupo de 233 duas vezes, 233/233). Tentei trocar a espera (até uma linha de material, teto de 6 s) e piorou (9 cenários sem material
estouram os 5 s do Jest; o esqueleto é `div`, não `tbody tr`, então o diagnóstico estava errado) — desfeito; fica registrado como instabilidade
sob carga, sem mudança.

## Revisão (Fase 5, feita por mim)

- **Achado e corrigido:** o ramo direto do `/aprovar` (`concluirAprovacaoDiretaSobTrava`) não tinha cenário — os três primeiros passavam pelo
  ramo que delega para `processarNota`. Entrou o 6º teste, que confere o status `APROVADO` (a marca do ramo direto) e a resposta inteira.
- **Conferido e sem achado:** a resposta sem aviso é a de antes (as suítes que congelam a resposta continuam verdes); o caminho que lança dentro de
  `reservarChegadaParaQuemEspera` cai no `console.warn` e devolve `[]` (a nota não falha por causa do aviso); *Inativos* continua indo ao servidor;
  o `qrMaterialId` (o material do QR) continua filtrando antes do status.

## Retro

1. **Estimado × gasto:** fica para a conclusão da estimativa (`ebebe8bd`), fora deste plano.
2. **O que ajudou:** o harness pronto do modal (`RecebimentosValidadeLote`) e o molde de `avisos_validade` da 194 — o aviso novo é a mesma
   forma (chave opcional + toast persistente).
3. **O que custou:** uma sabotagem mal feita (arquivo que nem carregava) e uma "correção" de espera com diagnóstico errado — as duas pegas porque
   o resultado não batia com o esperado (nenhuma linha impressa; 9 quedas em vez de 0).
4. **Spec errada:** a spec 01 dava o filtro como *"fica: é régua de negócio (C398)"* — a régua foi respondida e o item foi marcado como resolvido,
   com o texto antigo riscado, não apagado.

## Próxima tarefa detalhada

Volta a fila do plano da 353, que a 354 e a 355 (pedidas na projeção da semana) passaram na frente:

1. **Etapa 356 (candidata) — o motivo da lista na devolução ao cliente** (D (347) 4). `POST /api/almoxarifado/materiais-cliente/devolucoes`
   (`routes/almoxarifado/extended.js` ~996, gate `movimentar`, `DevolucaoClienteSchema`) grava `DEVOLUCAO_CLIENTE` com o `motivo` fixo *"Devolucao
   ao cliente ⟨cliente⟩"* e não aceita `motivo_id`. `DEVOLUCAO_CLIENTE` está em `TIPOS_DEDICADOS` (`schema.js` ~271): não está em
   `TIPOS_MOVIMENTO_ROTA` nem em `TIPOS_DE_MOTIVO`. Fase 0: medir se o tipo entra no cadastro (como `AJUSTE_INVENTARIO` na 352 — os `/tipos`
   congelados passam de 19 para 20 em `motivoDaDevolucao`, `motivoDoBloqueio`, `motivoDoDesbloqueio`, `motivoDoEstorno`,
   `motivosMovimentacaoCrud`) ou se reaproveita `SAIDA`. Molde: a 352 (`resolverMotivoDoInventario`, `TIPOS_OBRIGATORIAVEIS`, o 4º argumento
   `motivoIdDoCadastro`, o `motivo` fixo intocado). Tela: **Materiais de Clientes** (`/almoxarifado/materiais-clientes`), a janela de devolução.
2. **Alternativa — o aviso também na inspeção e na NC** (D (355) 1). A liberação passa pelo mesmo `distribuirParaOs` (o `acc.resultado` já traz
   `avisos_reserva_os`); falta levar a lista às respostas de `POST /inspecoes/:id/...` e `POST /nao-conformidades/:id/decidir` e às duas telas.
   **Atenção:** o contrato do `/decidir` está **congelado** (`naoConformidadeDecidir*` conferem a lista exata de chaves — a 353 já o atualizou
   uma vez): a chave nova tem de entrar na lista, e o commit tem de dizer.
3. Menor: filtrar a lista de devoluções pelo motivo da lista (D (353) 3) — o contrato já traz `motivo_da_lista_id`.
