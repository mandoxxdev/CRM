# Núcleo — Etapa 358: as contas vencidas no Financeiro (C411) e a OS cancelada fora das vencidas (C424)

> Fonte: a estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_vencidas-trilha-setores-configuracao.md` (`32b5434c`, itens 1 e 2,
> 45 min + 30 min). Avisos **C411** (Etapa 164) e **C424** (Etapa 169) de `docs/almoxarifado-novidades-por-etapa.md` (que também registra o
> núcleo). Letra B: **B1769** a **B1772**. Prefixo `almoxarifado` no nome do arquivo por convenção do documento que registra o núcleo.

## Medição (Fase 0, 14/12/2026)

**C411.** `GET /api/financeiro/contas-pagar` e `/contas-receber` (`server/index.js`, sem teste — o arquivo não carrega em teste) devolvem
`SELECT *` e filtram `status = ?`. Nenhum caminho grava `status = 'vencido'`: o formulário de conta não existe (os links *Editar* de
`Financeiro.js` apontam para rotas que o `App.js` não tem) e só o processamento da nota do almoxarifado cria conta a pagar, sempre
`pendente`. Logo: o cartão **Vencido** (`status === 'vencido'`) soma **zero** sempre, o selo mostra *pendente* na conta atrasada e o filtro
**Vencido** devolve lista vazia. O painel (`/financeiro/dashboard`) já conta as vencidas por `status IN ('pendente','parcial') AND
data_vencimento < hoje` (o hoje de Brasília, `diaLocal.hojeLocalISO`, Etapa 164). O cartão **Pendente** soma `status === 'pendente'`.

**C424.** `osVencida(os, agora)` em `client/src/components/OrdensServicoComercial.js` (Etapa 169, RN-169.03) exclui só `status ===
'concluido'`; a cancelada continua vencida no cartão *Vencidas*, no filtro **Vencidas** e no ⚠️ do cartão. O teste
`datasDasOsEDasTarefasNoDiaLocal.test.js` prende `cancelado → true` com o comentário *"C424: inalterado"*. O servidor trata como fechada a OS
`concluida/cancelada/encerrada/concluido/cancelado` (o Quadro de Produção, `index.js`).

## Decisões (letra B do documento do almoxarifado)

- **B1769 — a situação *vencido* é calculada no servidor, na consulta, e devolvida num campo novo `situacao`.** Vencida = `status` pendente
  (ou vazio, que a tela já mostra como *pendente*) com `data_vencimento` (os 10 primeiros caracteres) **antes** do hoje de Brasília — a mesma régua
  do painel do Financeiro. Nada é gravado; `status` sai como está no banco. **Descartado:** calcular só na tela (o filtro do servidor continuaria
  sem achar nada, e a régua ficaria em dois lugares); gravar `vencido` (viraria dado velho no dia seguinte e precisaria de rotina).
- **B1770 — o filtro de status passa a filtrar pela situação.** *Vencido* traz as pendentes atrasadas; *Pendente* traz só as pendentes **em dia**
  (a atrasada aparece como *vencido* — mostrá-la no filtro *Pendente* com o selo *vencido* confundiria). Os outros status não mudam.
  **Descartado:** *Pendente* incluir as atrasadas.
- **B1771 — *parcial* não vira vencido na lista.** O pedido é "a pendente com vencimento antes de hoje"; o painel conta *parcial* também.
  Nenhum caminho do sistema grava *parcial* hoje (medido). **Descartado:** incluir *parcial* — uma linha se o Financeiro pedir.
- **B1772 — OS cancelada não é vencida; a concluída já não era.** A régua passa a excluir as fechadas pelo mesmo conjunto do servidor
  (`concluido`, `concluida`, `cancelado`, `cancelada`, `encerrada`, sem diferença de maiúscula e espaço). **Descartado:** só `cancelado` (a variante
  feminina, que a Fábrica grava, ficaria de fora).

## Regras (RN-358.xx)

- **RN-358.01** — cada linha de `GET /api/financeiro/contas-pagar` e `/contas-receber` traz `situacao`: `'vencido'` quando o status (vazio = pendente)
  é pendente e o vencimento é anterior ao hoje de Brasília; senão o status (vazio → `'pendente'`). Às 23h30 de 14/12 (Brasília, 02h30 UTC do dia
  15), a conta que vence 14/12 **não** é vencida.
- **RN-358.02** — `?status=` filtra pela `situacao`: `vencido` → só as atrasadas; `pendente` → só as em dia; `pago`/`recebido`/outros → como antes.
- **RN-358.03** — a tela: o selo mostra a situação; o cartão **Vencido** soma as vencidas; **Pendente** / **A Receber** somam só as em dia; a
  planilha leva a situação na coluna *Status*.
- **RN-358.04** — a OS cancelada (e a concluída) não é vencida: fora do cartão *Vencidas*, do filtro **Vencidas** e do ⚠️.

## Contrato (congelado)

- `GET /api/financeiro/contas-pagar` e `GET /api/financeiro/contas-receber` — mesmos parâmetros (`search`, `status`, `periodo`), mesma ordem;
  cada linha ganha `situacao: string`. Nenhuma recusa nova.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** (`08d8a30c`) — servidor: as duas rotas saíram do `index.js` para `server/routes/financeiroContas.js` (mesma posição de registro,
  montado no harness), com `situacao` e o filtro. `financeiroContasVencidas.api.test.js` 9/9 (vermelho antes: 404). Controle positivo: 4
  sabotagens (`<=` no lugar de `<`, filtro por `status`, sem a guarda do vencimento vazio, status nulo fora) — todas vermelhas no cenário certo.
- [x] **T2** (`08d8a30c`) — tela do Financeiro: selo, cartões e planilha pela situação. `FinanceiroContasVencidas.test.js` 4/4. Controle positivo:
  3 sabotagens (ignorar `situacao`, o cartão Vencido pelo status, a planilha pelo status) — vermelhas.
- [x] **T3** (`65972ca7`) — OS: `osVencida` exclui as fechadas. O cenário da 169 trocou `cancelado → true` por `false` (a regra mudou); dois
  cenários novos (a régua e a tela). Controle positivo: 3 sabotagens — vermelhas (as asserções da cancelada caem, linhas 160/196/209).
- [x] **T4** (`08d8a30c`) — integração: o cenário novo em `buscaSemCaixaNasBuscasRestantes.api.test.js` sobe o **index.js de verdade** numa pasta
  vazia e pede as duas listas (busca nas duas caixas + `status=vencido` só a de 2000); com o `require` do registrador comentado, 404 (vermelho).
- [x] **T5** — revisão própria + fechamento.

## Divergências do plano

- **T4** — o plano dizia "rota → tela" num teste só; tela e servidor não rodam juntos nesta base. Ficou em duas metades com o contrato no meio (o
  `status=vencido` que a tela manda é o que o teste do servidor usa) e a fiação de produção provada pelo index.js de verdade.
- **Revisão própria (Fase 5, feita por mim, sem agente):** um achado real, corrigido antes do commit da documentação — o manual dizia
  *concluído*/*concluída* com acento, e a régua compara o status gravado sem acento; reescrito com os valores gravados. Nenhum outro.

## Retro (4 números)

- Rodadas de correção até verde: 0 (o vermelho de cada task era o esperado: 404 / selo antigo / `true` da cancelada).
- Achados da revisão: 1 real (o manual), 0 ruído.
- Paralelismo: nenhum (execução sequencial, pedido do André).
- Defeito que escapou: 1 — o teste antigo `vencimentosFrotasFinanceiroNoDiaLocal` (RN-164.08) pedia `status=pendente` para a conta do dia 1 já vencida; a B1770 mudou o filtro e ele não estava entre os vizinhos rodados. Pego pelo `test:api` inteiro da verificação final da 359 e corrigido em `60fa8189` (pede `vencido`; `pendente` traz nada).

## Próxima tarefa detalhada — Etapa 359 (itens 3 a 5 da estimativa de 14/12)

- **B33 (b)** — o Gestor lê a trilha do inventário, só leitura. A trilha mora em `GET /api/almoxarifado/auditoria` e `/auditoria/opcoes`
  (`routes/almoxarifado/extended.js`), gate `requirePermission('configurar')` = só ADMINISTRADOR; a trilha do inventário são as linhas
  `entidade = 'conferencia'` (gravadas em `routes/almoxarifado.js`: criação, contagem, conclusão, cancelamento). `auditoriaAtosEGate.api.test.js`
  prende GESTOR → 403 nomeando `configurar`. O menu (`Layout`, item `adminOnly`) é área do Matheus: não mexer — a entrada do Gestor tem de ser outra.
- **B41** — `GET /api/almoxarifado/setores-requisicao` (`extended.js`, só `auth`) devolve `qtd_permissoes` (`sectorMaterialService.listSetores`).
  Consumidores: `RequisicaoForm` (não usa a contagem) e a aba Setores de `ConfiguracoesAlmoxarifado` (mostra "N regra(s)"). O gate irmão
  (`/:id/permissoes`) é `isSystemAdmin || canConfigureAlmox`.
- **G9** — `canConfigureModule` do cliente aceita `role === 'admin'` (commit do mandoxxdev, 28/07); o do servidor, não. Precedente: B808/B811 (a
  tela segue o servidor; não alargar o servidor). A estimativa enviada diz "a tela de configurações passa a seguir a regra do servidor".
